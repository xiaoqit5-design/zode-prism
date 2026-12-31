import fs from 'node:fs';
import {createHash} from 'node:crypto';
const allowed=new Set(['xiaohu','xiaoman','xiaokui','xiaoxin','shijiu','cat-jumps']);
let cached;
export function readPetAssets(){
  if(cached)return cached;
  const manifest=JSON.parse(fs.readFileSync(new URL('../assets/pets/manifest.json',import.meta.url),'utf8'));
  const out={};
  for(const item of manifest){
    if(!allowed.has(item.kind)||item.file!=='assets/pets/'+item.kind+'.png'||out[item.kind]||!/^[a-f0-9]{64}$/.test(item.sha256))throw Error('Invalid pet asset manifest');
    const bytes=fs.readFileSync(new URL('../'+item.file,import.meta.url));
    if(bytes.length>8*1024*1024||bytes.subarray(0,8).toString('hex')!=='89504e470d0a1a0a'||createHash('sha256').update(bytes).digest('hex')!==item.sha256)throw Error('Pet asset integrity: '+item.kind);
    out[item.kind]='data:image/png;base64,'+bytes.toString('base64');
  }
  return cached=Object.freeze(out);
}
