/* Zcode Prism · GPL-3.0-only · Open-source privacy, security and attribution gate.
 * Run via `npm run test:gates` before committing or publishing to GitHub. */
import fs from 'node:fs';
import {createHash} from 'node:crypto';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { readSpectrumAsset, spectrumPoster, spectrumVideo, spectrumReading } from '../prism/src/config/spectrum.mjs';
import { readSupportCode, supportImages } from '../prism/src/runtime/support-codes.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const REPO_ROOT = path.resolve(__dirname, '..');
// The upstream legal files travel with the vendored runtime under prism/.
const VENDOR_ROOT = path.join(REPO_ROOT, 'prism');

const REQUIRED_LEGAL_FILES = ['LICENSE', 'NOTICE', 'NOTICE-ZCODE-PRISM.md', 'THIRD_PARTY_NOTICES.md', 'README.md', 'package.json', 'project.json'];
const BINARY_MEDIA_EXTS = new Set(['.png', '.jpg', '.jpeg', '.webp', '.gif', '.avif', '.mp4', '.webm', '.bin', '.exe']);
// The test suite renders preview screenshots into the working tree. They are ignored by git and never published.
const GENERATED_PREVIEWS = /^zcode-prism-[a-z-]+\.png$/;

function walkFiles(dir, out = []) {
  for (const ent of fs.readdirSync(dir, { withFileTypes: true })) {
    if (['.git', 'node_modules', 'dist'].includes(ent.name)) continue;
    const full = path.join(dir, ent.name);
    if (ent.isDirectory()) walkFiles(full, out);
    else if (ent.isFile()) out.push(full);
  }
  return out;
}

export function runPrivacyAndLicenseGate({ rootDir = REPO_ROOT } = {}) {
  const errors = [];
  const currentUser = os.userInfo().username;

  for (const rel of REQUIRED_LEGAL_FILES) {
    if (!fs.existsSync(path.join(rootDir, rel))) {
      errors.push(`Missing required legal/doc file: ${rel}`);
    }
  }

  // The signed update payload is bound to this identity. A placeholder would make every release unverifiable.
  try {
    const { repository } = JSON.parse(fs.readFileSync(path.join(rootDir, 'project.json'), 'utf8'));
    if (typeof repository !== 'string' || !/^[A-Za-z0-9-]+\/[A-Za-z0-9._-]+$/.test(repository) || repository.startsWith('PENDING/')) {
      errors.push('project.json must name the real GitHub owner/repository of the release page');
    }
  } catch {
    errors.push('project.json is missing or unreadable');
  }

  // Verify GPL-3.0 + RMvdesi upstream attribution where the notices and the adapted runtime live.
  for (const rel of ['NOTICE', 'THIRD_PARTY_NOTICES.md', 'NOTICE-ZCODE-PRISM.md', 'prism/src/runtime/prism-dock.js']) {
    const p = path.join(rootDir, rel);
    if (!fs.existsSync(p)) continue;
    const text = fs.readFileSync(p, 'utf8');
    if (!text.includes('RMvdesi') || !/obsidian[- ]prism/i.test(text)) {
      errors.push(`Missing upstream attribution (RMvdesi/obsidian-prism) in ${rel}`);
    }
    if (!/GPL-3\.0/i.test(text)) {
      errors.push(`Missing GPL-3.0 license reference in ${rel}`);
    }
  }

  // Require an exact path and digest for each bundled asset. Reject other media.
  const approved = new Set();
  for (const asset of supportImages) {
    if (readSupportCode(asset, VENDOR_ROOT)) approved.add('prism/' + asset.file);
    else errors.push('Missing or modified support image: prism/' + asset.file);
  }
  for (const asset of [spectrumPoster, spectrumVideo, spectrumReading]) {
    if (readSpectrumAsset(asset, VENDOR_ROOT)) approved.add('prism/' + asset.file);
    else errors.push('Missing or modified wallpaper asset: prism/' + asset.file);
  }
  const allFiles = walkFiles(rootDir);
  try {
    const pets=JSON.parse(fs.readFileSync(path.join(rootDir,'assets/pets/manifest.json'),'utf8'));
    const names=new Set(['xiaohu','xiaoman','xiaokui','xiaoxin','shijiu','cat-jumps']);
    for(const item of pets){
      if(!names.delete(item.kind)||item.file!=='assets/pets/'+item.kind+'.png'||!/^[a-f0-9]{64}$/.test(item.sha256))throw Error('Invalid pet art manifest');
      const bytes=fs.readFileSync(path.join(rootDir,item.file));
      if(bytes.subarray(0,8).toString('hex')!=='89504e470d0a1a0a'||createHash('sha256').update(bytes).digest('hex')!==item.sha256)throw Error('Modified pet art: '+item.kind);
      approved.add(item.file);
    }
  }catch(e){errors.push(e.message);}
  for (const full of allFiles) {
    const rel = path.relative(rootDir, full).replace(/\\/g, '/');
    if (GENERATED_PREVIEWS.test(rel)) continue;
    const ext = path.extname(full).toLowerCase();
    if (approved.has(rel)) continue;
    if (BINARY_MEDIA_EXTS.has(ext)) {
      errors.push(`Unexpected binary/media artifact inside repository: ${rel}`);
      continue;
    }
    const content = fs.readFileSync(full, 'utf8');
    if (currentUser && currentUser.length >= 3 && content.includes(currentUser)) {
      errors.push(`Detected local OS username leak in ${rel}`);
    }
    if (/C:\\Users\\[A-Za-z0-9._-]+/i.test(content) || /\/Users\/[A-Za-z0-9._-]+/.test(content)) {
      errors.push(`Detected hardcoded user home path in ${rel}`);
    }
    if (/-----BEGIN [A-Z ]*PRIVATE KEY-----/.test(content) || /\.(pfx|p12|key|pem)$/i.test(rel)) {
      errors.push('Potential signing secret: ' + rel);
    }
    if (/ghp_[A-Za-z0-9]{20,}|github_pat_[A-Za-z0-9_]{20,}|sk-[A-Za-z0-9]{20,}|AIza[A-Za-z0-9_-]{20,}/.test(content)) {
      errors.push(`Detected secret/token pattern in ${rel}`);
    }
    // Tests name the official package path only to assert the target filter; they never touch it.
    if (!rel.startsWith('test/') && rel !== 'tools/privacy-gate.mjs' && /app\.asar/i.test(content) && /write|patch|modify|unlink|rmSync/i.test(content)) {
      errors.push(`Potential official binary modification detected in ${rel}`);
    }
  }

  return { ok: errors.length === 0, checkedFiles: allFiles.length, errors };
}

if (process.argv[1] && fs.existsSync(process.argv[1]) &&
    import.meta.url === pathToFileURL(fs.realpathSync(process.argv[1])).href) {
  const res = runPrivacyAndLicenseGate();
  console.log(JSON.stringify(res, null, 2));
  if (!res.ok) process.exitCode = 1;
}
