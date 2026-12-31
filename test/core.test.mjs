import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { eligible, Session } from '../src/cdp.mjs';
import { runtimeBundle } from '../src/bundle.mjs';
import { normalize } from '../src/config.mjs';
import { Script, createContext } from 'node:vm';

test('rich settings normalize values and keep deferred integrations disabled',()=>{
  const c=normalize({themeMode:'invalid',accent:'red; color:red',taskIsland:true,wallpaper:{blur:100,panelAlpha:-1},mascot:{species:'unknown',taskReactions:true}});
  assert.equal(c.wallpaper.blur,24);assert.equal(c.wallpaper.panelAlpha,0);assert.equal(c.mascot.species,'cat');
  assert.equal(c.accent,'follow');assert.equal(c.taskIsland,false);assert.equal(c.mascot.taskReactions,false);
});
test('only exact ZCode main renderer file targets are eligible',()=>{
  const target={type:'page',url:'file:///C:/ZCode/resources/app.asar/out/renderer/index.html',webSocketDebuggerUrl:'ws://127.0.0.1:1234/devtools/page/abc'};
  assert(eligible(target));
  for(const url of ['https://example.com/out/renderer/index.html','file:///out/renderer/plugin-sandbox.html','file:///out/renderer/index.html.evil','devtools://devtools/bundled/inspector.html'])assert(!eligible({...target,url}));
  assert(!eligible({...target,type:'iframe'}));
});
test('CDP sockets must use the verified loopback port',()=>{
  for(const url of ['ws://example.com:1234/devtools/page/a','ws://127.0.0.1:9999/devtools/page/a','ws://127.0.0.1:1234/other','ws://user@127.0.0.1:1234/devtools/page/a'])assert.throws(()=>new Session(url,1234));
});
test('full Prism bundle parses and includes original gallery and video controls',()=>{
  const source=runtimeBundle();new Script(source);
  assert(source.includes('mountPrismDock'));assert(source.includes('mountWallpaperEngine'));assert(source.includes('uploadMediaFile'));
  assert(!source.includes("location.protocol !== 'app:'"));
});
test('anime species persist independently and mixed teams stay capped at four',()=>{
  for(const species of ['doraemon','pikachu','totoro'])assert.equal(normalize({mascot:{species}}).mascot.species,species);
  const c=normalize({mascot:{customTeam:true,lineup:['doraemon','pikachu','totoro','cat','clawd','pikachu']}});
  assert.deepEqual(c.mascot.lineup,['doraemon','pikachu','totoro','cat']);
});
test('vector characters retain distinct expressions, reuse frames, and fit the existing stage',()=>{
  const context=createContext({});new Script(fs.readFileSync(new URL('../src/anime-pets.js',import.meta.url),'utf8')+';globalThis.art=animePets;').runInContext(context);
  const signatures=new Set();
  for(const kind of ['doraemon','pikachu','totoro']){
    const idle=context.art.layers(kind,'idle',0,{noShadow:true})[0];signatures.add(idle.signature);
    const sleeping=context.art.layers(kind,'sleep',0,{noShadow:true})[0];
    const blink=context.art.layers(kind,'idle',0,{noShadow:true,blink:true})[0];
    const dressed=context.art.layers(kind,'idle',0,{noShadow:true,winter:true})[0];
    assert.equal(idle.vector.kind,kind);assert.equal(idle.vector.closed,false);
    assert.equal(sleeping.vector.sleep,true);assert.equal(blink.vector.closed,true);assert.equal(dressed.vector.winter,true);
    assert.notEqual(idle.signature,sleeping.signature);assert.notEqual(idle.signature,blink.signature);assert.notEqual(idle.signature,dressed.signature);
    assert.equal(idle,context.art.layers(kind,'idle',0,{noShadow:true})[0]);
    assert((17+idle.oy)*3>=0);assert((17+idle.oy+idle.h)*3<=84);
  }
  assert.equal(signatures.size,3);
});
test('old settings and wallpaper migrate once with a recoverable backup; gallery survives reset',()=>{
  const dir=fs.mkdtempSync(path.join(os.tmpdir(),'zcode-prism-config-'));
  try{
    fs.writeFileSync(path.join(dir,'config.json'),JSON.stringify({theme:'iris',pet:true,species:'whale',wallpaper:true,blur:5,dim:31,fit:'contain'}));
    fs.writeFileSync(path.join(dir,'wallpaper.txt'),'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jRZkAAAAASUVORK5CYII=');
    const moduleUrl=new URL('../src/config.mjs',import.meta.url).href;
    const run=script=>execFileSync(process.execPath,['--input-type=module','-e',`import {readConfig,saveConfig,store} from ${JSON.stringify(moduleUrl)};${script}`],{env:{...process.env,ZCODE_PRISM_DATA_DIR:dir},encoding:'utf8',windowsHide:true});
    const first=JSON.parse(run('console.log(JSON.stringify(readConfig()))'));
    assert.equal(first.wallpaper.library.length,1);assert.equal(first.wallpaper.enabled,true);assert.equal(first.wallpaper.fit,'contain');assert.equal(first.mascot.species,'whale');
    assert(fs.existsSync(path.join(dir,'config.v0.1.backup.json')));
    assert.equal(JSON.parse(run('console.log(JSON.stringify(readConfig()))')).wallpaper.library.length,1);
    assert.equal(run(`try{store.resolveWallpaperFilePath('../escape.png');console.log(store.resolveWallpaperFilePath('../escape.png')===null)}catch{console.log(true)}`).trim(),'true');
    assert.equal(run(`try{store.saveWallpaperBuffer({buffer:Buffer.alloc(1),name:'x',mime:'image/svg+xml'});console.log('bad')}catch{console.log('rejected')}`).trim(),'rejected');
    fs.writeFileSync(path.join(dir,'config.json'),'{broken');
    assert.equal(run(`try{readConfig();console.log('bad')}catch{console.log('rejected')}`).trim(),'rejected');
    assert.equal(fs.readFileSync(path.join(dir,'config.json'),'utf8'),'{broken');
  }finally{
    const resolved=path.resolve(dir);assert(resolved.startsWith(path.resolve(os.tmpdir())+path.sep)&&path.basename(resolved).startsWith('zcode-prism-config-'));
    fs.rmSync(resolved,{recursive:true,force:true});
  }
});
