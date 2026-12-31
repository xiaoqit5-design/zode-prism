import {createUpdater} from './updates/service.mjs';
import {UPDATE_ACCESS} from '../prism/src/runtime/bundle-compiler.mjs';
import fs from 'node:fs';
import path from 'node:path';
import { dataDir, readConfig, saveConfig, mergeConfig, writeJson, defaults, store } from './config.mjs';
import { Session, bindingName } from './cdp.mjs';
import { runtimeBundle, bundleVersion } from './bundle.mjs';
import { activeMediaKey, selectWallpaperFile, transferWallpaper } from '../prism/src/daemon/wallpaper-media.mjs';
import { createEngine } from '../prism/src/daemon/wallpaper-engine/service.mjs';
import { ALLOWED_IMAGE_MIMES, ALLOWED_VIDEO_MIMES, MAX_IMAGE_BYTES, MAX_VIDEO_BYTES } from '../prism/src/config/schema.mjs';

export async function runDaemon(inspect,daemonPid,options={}) {
  fs.mkdirSync(dataDir,{recursive:true});
  const lock=path.join(dataDir,'daemon.pid'),stopFlag=path.join(dataDir,'stop');
  if(daemonPid())return;
  if(fs.existsSync(lock))fs.rmSync(lock,{force:true});
  try{fs.writeFileSync(lock,String(process.pid),{flag:'wx'});}catch(e){if(e.code==='EEXIST')return;throw e;}
  fs.rmSync(stopFlag,{force:true});
  const log=message=>fs.appendFileSync(path.join(dataDir,'daemon.log'),`[${new Date().toISOString()}] ${message}\n`);
  const sessions=new Map(),uploads=new Map(),engine=createEngine(dataDir,{platform:options.enginePlatform??process.platform});let stopped=false,mutation=Promise.resolve(),lastError='';
  process.on('SIGTERM',()=>stopped=true);process.on('SIGINT',()=>stopped=true);
  // Tests inject a synthetic GitHub transport and an ephemeral verification key.
  const updater=createUpdater({request:options.request,verify:options.verify,notify:(state,restore)=>{for(const e of sessions.values())if(e.ready&&!e.session.closed)void pushUpdate(e,state,e===restore);}});
  let bundle=runtimeBundle(updater.ui),build=bundleVersion(updater.ui),config=readConfig();
  async function pushUpdate(entry,state=updater.state(),restore=false){
    await entry.session.evaluate('window.__zcodePrismUpdateState?.('+JSON.stringify(state)+','+restore+')').catch(()=>{});
  }
  async function activate(entry,ui){
    const script=runtimeBundle(ui),expected=bundleVersion(ui);
    entry.attaching=true;
    try{await entry.sync;await entry.session.evaluate(script);await deliver(entry,true);
      if(!await entry.session.evaluate('window.__zcodePrism?.build==='+JSON.stringify(expected)+' && !!document.getElementById("zcode-prism-dock-host")'))throw Error('activation');
      entry.ready=true;engine.attach(entry);
    }finally{entry.attaching=false;}
  }
  async function deliver(entry,force=false) {
    const send=async()=>{
      const cfg=config,key=activeMediaKey(cfg),media=force||entry.mediaKey!==key;
      if(media&&key)await transferWallpaper(entry.session,cfg);
      const payload={...cfg,_thumbs:store.readPreviews(cfg.wallpaper)};
      const ok=await entry.session.evaluate(`window.__zcodePrismApplyHostState?.(${JSON.stringify(payload)},${media},true)`);
      if(ok!==true)throw new Error('ZCode 窗口未接受 Prism 设置');
      entry.mediaKey=key;
    };
    const job=(entry.sync||Promise.resolve()).catch(()=>{}).then(send);entry.sync=job;
    try{await job;}finally{if(entry.sync===job)entry.sync=null;}
  }
  async function broadcast(force=false){
    const result=await Promise.allSettled([...sessions.values()].filter(e=>e.ready&&!e.attaching&&!e.session.closed).map(e=>deliver(e,force)));
    for(const r of result)if(r.status==='rejected')log('同步失败：'+r.reason.message);
  }
  async function mediaError(entry,reason='failed'){await entry.session.evaluate(`window.__zcodePrismMediaError?.(${JSON.stringify(reason)})`).catch(()=>{});}
  async function request(entry,raw) {
    if(stopped||entry.session.closed||typeof raw!=='string'||raw.length>225000)return;
    let msg;try{msg=JSON.parse(raw);}catch{return;}
    try {
      if(msg.type==='uiUpdate'){if(msg.access===UPDATE_ACCESS&&entry.ready)await updater.command(entry,msg);return;}
      if(msg.type==='engineGallery'){void engine.open(entry);return;}
      if(msg.type==='enginePreferences'){engine.save(entry,msg);return;}
      if(msg.type==='requestSync'){if(!entry.attaching&&entry.ready)await deliver(entry,true);return;}
      if(msg.type==='patchConfig'){
        if(!msg.patch||typeof msg.patch!=='object'||Array.isArray(msg.patch))return;
        const patch=structuredClone(msg.patch);
        if(patch.wallpaper){if(typeof patch.wallpaper!=='object'||Array.isArray(patch.wallpaper))return;selectWallpaperFile(config.wallpaper,patch.wallpaper);}
        config=saveConfig(mergeConfig(config,patch));await broadcast();return;
      }
      if(msg.type==='resetConfig'){
        config=saveConfig({...defaults,wallpaper:{...config.wallpaper,...defaults.wallpaper,file:config.wallpaper.file,name:config.wallpaper.name,mime:config.wallpaper.mime,kind:config.wallpaper.kind,library:config.wallpaper.library,favorites:config.wallpaper.favorites,recent:config.wallpaper.recent,enabled:false}});
        await broadcast();return;
      }
      if(msg.type==='wallpaperClear'){
        if(typeof msg.file!=='string')return;
        config=saveConfig(store.clearWallpaper(undefined,msg.file));await broadcast();return;
      }
      if(msg.type==='wallpaperStart'){
        const mime=String(msg.mime||'').toLowerCase(),count=msg.totalChunks;
        if(!ALLOWED_IMAGE_MIMES.includes(mime)&&!ALLOWED_VIDEO_MIMES.includes(mime))throw new Error('不支持的媒体格式');
        if(typeof msg.id!=='string'||msg.id.length>100||!Number.isInteger(count)||count<1||count>350)throw new Error('无效上传');
        uploads.set(entry,{id:msg.id,mime,name:String(msg.name||'壁纸').slice(0,128),thumb:msg.thumb,count,chunks:[],chars:0,at:Date.now()});return;
      }
      const up=uploads.get(entry);
      if(!up||up.id!==msg.id||Date.now()-up.at>120000)return;
      if(msg.type==='wallpaperChunk'){
        if(!Number.isInteger(msg.index)||msg.index<0||msg.index>=up.count||typeof msg.data!=='string'||msg.data.length>200000||!/^[A-Za-z0-9+/]*={0,2}$/.test(msg.data))throw new Error('无效媒体分块');
        up.chars+=msg.data.length-(up.chunks[msg.index]?.length||0);
        const max=ALLOWED_VIDEO_MIMES.includes(up.mime)?MAX_VIDEO_BYTES:MAX_IMAGE_BYTES;
        if(up.chars>Math.ceil(max/3)*4)throw new Error('媒体文件超出大小限制');
        up.chunks[msg.index]=msg.data;return;
      }
      if(msg.type==='wallpaperCommit'){
        uploads.delete(entry);
        if(up.chunks.filter(x=>typeof x==='string').length!==up.count)throw new Error('媒体上传不完整');
        const saved=store.saveWallpaperBuffer({buffer:Buffer.from(up.chunks.join(''),'base64'),name:up.name,mime:up.mime,thumb:up.thumb});
        config=saveConfig(saved.config);await broadcast(true);
      }
    }catch(e){uploads.delete(entry);log('设置操作失败：'+e.message);await mediaError(entry,e.message==='library-full'?'full':'failed');}
  }
  log('Zcode Prism 0.4.0 daemon started');
  try {
    while(!stopped&&!fs.existsSync(stopFlag)){
      try {
        await mutation;
        if(updater.pending){await updater.apply([...sessions.values()].filter(e=>e.ready&&!e.session.closed),activate);bundle=runtimeBundle(updater.ui);build=bundleVersion(updater.ui);}
        const state=await inspect(),current=new Set();
        for(const target of state.pages){
          current.add(target.id);let entry=sessions.get(target.id);
          if(entry?.session.closed){sessions.delete(target.id);entry=null;}
          if(!entry){
            const session=new Session(target.webSocketDebuggerUrl,state.port);await session.connect();
            entry={session,ready:false,attaching:true,mainWindow:true,mediaKey:null};sessions.set(target.id,entry);
            session.onBinding=raw=>{mutation=mutation.then(()=>request(entry,raw)).catch(e=>log(e.message));};
            await session.send('Runtime.enable');await session.send('Runtime.addBinding',{name:bindingName});
          }
          try {
            const valid=await entry.session.evaluate(`window.__zcodePrism?.build===${JSON.stringify(build)} && !!document.getElementById('zcode-prism-dock-host')`);
            if(!valid){entry.attaching=true;await entry.sync;await entry.session.evaluate(bundle);entry.ready=true;await deliver(entry,true);entry.attaching=false;engine.attach(entry);await pushUpdate(entry);}
          }catch(e){entry.ready=false;entry.session.close();sessions.delete(target.id);throw e;}
        }
        for(const [id,entry] of sessions)if(!current.has(id)){entry.ready=false;uploads.delete(entry);entry.session.close();sessions.delete(id);}
        for(const [entry,up] of uploads)if(Date.now()-up.at>120000)uploads.delete(entry);
        writeJson('state.json',{status:sessions.size?'ready':state.running?'restart-required':'waiting-for-zcode',version:'0.4.0',build,attachedWindows:sessions.size,port:state.port,updatedAt:new Date().toISOString()});lastError='';
      }catch(e){if(lastError!==e.message){log(e.stack||e.message);lastError=e.message;}writeJson('state.json',{status:'error',error:e.message,updatedAt:new Date().toISOString()});}
      for(let i=0;i<16&&!stopped&&!fs.existsSync(stopFlag);i++)await new Promise(r=>setTimeout(r,250));
    }
  } finally {
    stopped=true;await mutation;await engine.stop();
    await Promise.allSettled([...sessions.values()].map(async e=>{try{await e.sync;await e.session.evaluate('window.__zcodePrismEnginePanel?.dispose();window.__zcodePrismDispose?.();delete window.__zcodePrism;');await e.session.send('Runtime.removeBinding',{name:bindingName});}finally{e.ready=false;e.session.close();}}));
    fs.rmSync(lock,{force:true});fs.rmSync(stopFlag,{force:true});writeJson('state.json',{status:'stopped',attachedWindows:0,updatedAt:new Date().toISOString()});log('Stopped');
  }
}
