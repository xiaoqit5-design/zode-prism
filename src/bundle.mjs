import fs from 'node:fs';
import { createHash } from 'node:crypto';
import { Script } from 'node:vm';
import { compileRuntimeBundle } from '../prism/src/runtime/bundle-compiler.mjs';
import { defaults } from './config.mjs';
import {readPetAssets} from './pet-assets.mjs';

const read=n=>fs.readFileSync(new URL(n,import.meta.url),'utf8');
let cached,build,lastUpdate;
export const ZCODE_PARTS=Object.freeze(['task-stubs.js','usage-metrics.mjs','zcode-usage.js','anime-pets.js','zcode-adapter.js','zcode-surfaces.css','zcode-usage.css','zcode-views.js']);
export function runtimeBundle(update=null) {
  if(cached&&lastUpdate===update)return cached;
  const read=n=>update?.files['zcode/'+n]??fs.readFileSync(new URL(n,import.meta.url),'utf8');
  let source=compileRuntimeBundle(defaults,update).script;
  const vendor=name=>update?.files[name]??fs.readFileSync(new URL('../prism/src/runtime/'+name,import.meta.url),'utf8');
  source=source.replace(vendor('task-signals.js'),read('task-stubs.js'));
  source=source.replace(vendor('task-feedback.js'),'');
  source=source.replace(vendor('composer-controls.js'),()=>read('usage-metrics.mjs').replace(/^export /gm,'')+'\n'+read('zcode-usage.js'));
  source=source.replace('const mascotRig =',()=> 'const ZCODE_PET_ATLASES='+JSON.stringify(readPetAssets())+';\n'+read('anime-pets.js')+'\nconst mascotRig =');
  for(const name of ['appearanceView','motionView','mascotView','systemView'])source=source.replace('function '+name+'(', 'function upstream'+name[0].toUpperCase()+name.slice(1)+'(');
  source=source.replace("if (win.top !== win || location.protocol !== 'app:' || location.host !== '-') return;",
    "if(win.top!==win || location.protocol!=='file:')return;");
  source=source.replace("if (!['/index.html', '/detached-window.html'].includes(location.pathname)) return;",
    "if(!/\\/out\\/renderer\\/index\\.html$/i.test(decodeURIComponent(location.pathname)))return;");
  source=source.replace("const win = window, doc = document;",`const win = window, doc = document;\n${read('zcode-adapter.js')}`);
  // Vendor source and attribution are unchanged on disk; each application's runtime is namespaced.
  source=source.replaceAll('codex-prism','zcode-prism').replaceAll('codexPrism','zcodePrism');
  source=source.replace('styleEl.textContent = STYLE_CSS;',`styleEl.textContent = STYLE_CSS + ${JSON.stringify(read('zcode-surfaces.css')+'\n'+read('zcode-usage.css'))};`);
  source=source.replace("de.dataset.theme === 'light'", "de.classList.contains('dark') ? false : true");
  // Replace the whole mode expression: ZCode uses the .dark class rather than data-theme.
  source=source.replace("(de.classList.contains('dark') ? false : true ? 'light' : 'dark')", "(de.classList.contains('dark') ? 'dark' : 'light')");
  source=source.replace("['data-theme', 'lang', 'data-codex-window-type', 'data-reduced-motion']", "['class','lang','data-codex-window-type','data-reduced-motion']");
  source=source.replace('lifetime.abort();','lifetime.abort();disposeZcodeAnchors();');
  const native=`const native=getComputedStyle(de);for(const [key,token,fallback] of [['bg','background','#17171a'],['side','sidebar','#111114'],['card','card','#232329'],['ink','foreground','#eee'],['accent','primary','#a78bfa']])de.style.setProperty('--zp-native-'+key,native.getPropertyValue('--color-'+token).trim()||fallback);`;
  source=source.replace('let config = initial, disposed',`${read('zcode-views.js')}\n${native}\nlet config = initial, disposed`);
  source=source.replace("location.pathname==='/index.html'", "/\\/out\\/renderer\\/index\\.html$/i.test(location.pathname)");
  source=source.replace('win.__zcodePrismDispose = dispose;',`win.__zcodePrism={version:'0.4.4',build:'__ZCODE_BUILD__',dispose,inspect:()=>({config,ready:!!dock,hasWallpaper:!!paper?.media,pets:mascot?.inspect(),petArtReady:animePets.artReady(),usage:zcodeUsageController?.inspect()}),heartbeat:()=>{}};win.__zcodePrismDispose = dispose;`);
  source=source.replace("text('启用 Codex Prism','Enable Codex Prism')", "text('启用 Zcode Prism','Enable Zcode Prism')");
  source=source.replace("if (name.startsWith('--zcode-prism-'))", "if (name.startsWith('--zcode-prism-') || name.startsWith('--zp-native-'))");
  // Upgrade the v0.1 adapter in-place, with no application restart or editor changes.
  build=createHash('sha256').update(source).digest('hex').slice(0,12);
  source=`if(window.__zcodePrism?.build!==${JSON.stringify(build)})window.__zcodePrism?.dispose();\n${source.replace('__ZCODE_BUILD__',build)}`;
  new Script(source);
  lastUpdate=update;cached=source;return source;
}
export function bundleVersion(update=null) { runtimeBundle(update);return build; }
