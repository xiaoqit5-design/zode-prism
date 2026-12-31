import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import { createDefaultConfig, normalizeConfig } from '../prism/src/config/schema.mjs';
import * as store from '../prism/src/config/store.mjs';

export const dataDir=process.env.ZCODE_PRISM_DATA_DIR||path.join(os.homedir(),'.zcode-prism');
const disabled={taskFlow:false,taskIsland:false,petWorkbench:false,nativeExport:false,dotBackground:false};
export const defaults=Object.freeze({...createDefaultConfig(),...disabled,language:'zh-CN',mascot:{...createDefaultConfig().mascot,taskReactions:false}});
export function normalize(input={}) {
  return {...normalizeConfig({...defaults,...input,...disabled,mascot:{...defaults.mascot,...input?.mascot,taskReactions:false}}),zcodeUsageVersion:1};
}
export function writeJson(name,value) {store.atomicWriteFileSync(path.join(dataDir,name),JSON.stringify(value,null,2));}
export function saveConfig(value){const c=normalize(value);writeJson('config.json',c);return c;}
export function mergeConfig(current,patch){return normalize({...current,...patch,wallpaper:{...current.wallpaper,...patch.wallpaper},mascot:{...current.mascot,...patch.mascot}});}
export function readConfig() {
  const file=path.join(dataDir,'config.json');
  if(!fs.existsSync(file))return saveConfig(defaults);
  let raw;
  try{raw=JSON.parse(fs.readFileSync(file,'utf8').replace(/^\uFEFF/,''));}
  catch(e){throw new Error(`配置文件无法读取：${e.message}`);}
  if(raw&&typeof raw.wallpaper==='boolean'){
    const backup=path.join(dataDir,'config.v0.1.backup.json');if(!fs.existsSync(backup))store.atomicWriteFileSync(backup,JSON.stringify(raw,null,2));
    const next=normalize({...defaults,accent:['iris','ocean','forest','rose'].includes(raw.theme)?({iris:'iris',ocean:'cobalt',forest:'follow',rose:'iris'}[raw.theme]):'follow',
      darkPalette:raw.theme==='native'?'host':'obsidian',lightPreset:raw.theme==='native'?'host':'crystal',motionLevel:raw.motion===false?'off':'smooth',
      wallpaper:{...defaults.wallpaper,blur:raw.blur,dim:raw.dim,fit:raw.fit},mascot:{...defaults.mascot,enabled:raw.pet!==false,species:raw.species,group:'solo'}});
    saveConfig(next);
    const legacy=path.join(dataDir,'wallpaper.txt');
    if(fs.existsSync(legacy)){
      const data=fs.readFileSync(legacy,'utf8'),m=/^data:(image\/(?:png|jpeg|webp));base64,([A-Za-z0-9+/=]+)$/.exec(data);
      if(m){const saved=store.saveWallpaperBuffer({buffer:Buffer.from(m[2],'base64'),name:'原有壁纸',mime:m[1]});return saveConfig({...saved.config,wallpaper:{...saved.config.wallpaper,enabled:raw.wallpaper}});}
    }
    return next;
  }
  if(raw?.zcodeUsageVersion!==1){
    const backup=path.join(dataDir,'config.before-usage-v1.json');if(!fs.existsSync(backup))store.atomicWriteFileSync(backup,JSON.stringify(raw,null,2));
    return saveConfig({...raw,contextCapsule:true,cacheHitRate:true,outputTps:true,hideNativeRing:false});
  }
  return normalize(raw);
}
export { store };
