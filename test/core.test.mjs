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
  for(const species of ['doraemon','pikachu','totoro','xiaohu','xiaoman','xiaokui','xiaoxin','shijiu'])assert.equal(normalize({mascot:{species}}).mascot.species,species);
  assert.equal(normalize({mascot:{species:'小虎'}}).mascot.species,'cat');
  const c=normalize({mascot:{customTeam:true,lineup:['doraemon','pikachu','totoro','xiaohu','cat','clawd','pikachu']}});
  assert.deepEqual(c.mascot.lineup,['doraemon','pikachu','totoro','xiaohu']);
  assert.ok(c.mascot.winterPets.includes('xiaohu'));
});
test('vector characters retain distinct expressions, reuse frames, and fit the existing stage',()=>{
  const context=createContext({});new Script(fs.readFileSync(new URL('../src/anime-pets.js',import.meta.url),'utf8')+';globalThis.art=animePets;').runInContext(context);
  const signatures=new Set();
  for(const kind of ['doraemon','pikachu','totoro','xiaohu','xiaoman','xiaokui','xiaoxin','shijiu']){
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
  assert.equal(signatures.size,8);
});
test('小虎 paints every state on a recorded canvas: ruffled collar, ringed tail and winter scarf',()=>{
  const context=createContext({Path2D:class{constructor(d){this.d=d;}}});new Script(fs.readFileSync(new URL('../src/anime-pets.js',import.meta.url),'utf8')+';globalThis.art=animePets;').runInContext(context);
  const calls=[];
  const ctx=new Proxy({},{get:(t,k)=>k in t?t[k]:(...a)=>{calls.push(k);},set:(t,k,v)=>{t[k]=v;return true;}});
  const paint=(pose,opts={})=>{calls.length=0;for(const part of context.art.layers('xiaohu',pose,0,{noShadow:true,...opts}))if(part.vector)context.art.paint(ctx,part,0,0,part.w*9,part.h*9);return calls;};
  const ellipses=(pose,opts)=>paint(pose,opts).filter(k=>k==='ellipse').length,strokes=(pose,opts)=>paint(pose,opts).filter(k=>k==='stroke').length;
  // Hind feet 2, collar scallops 6, eye patches 2, eye discs 10 and the nose highlight 1.
  assert.equal(ellipses('idle'),21);
  // Closed eyes drop the ten discs; a happy 小虎 lifts two cream paws and shows a tongue.
  assert.equal(ellipses('idle',{blink:true}),11);
  assert.equal(ellipses('sleep'),11);
  assert.equal(ellipses('happy'),14);
  // The scarf adds three outlined strokes on top of the striped coat and ringed tail.
  assert.equal(strokes('idle',{winter:true}),strokes('idle')+3);
  assert.ok(strokes('idle')>20);
});
test('idle crawling starts promptly and four footstep phases alternate',()=>{
  const context=createContext({});new Script(fs.readFileSync(new URL('../src/anime-pets.js',import.meta.url),'utf8')+';globalThis.art=animePets;').runInContext(context);
  for(const [elapsed,pose]of [[0,'idle'],[2499,'idle'],[2500,'crawl'],[14000,'crawl'],[900000,'crawl']])assert.equal(context.art.idlePose(elapsed),pose);
  for(const kind of ['pikachu','xiaohu','xiaoman','xiaoxin','xiaokui','shijiu']){
    assert(context.art.canCrawl(kind));
    const frames=[0,2,4,6].map(t=>context.art.layers(kind,'crawl',t,{noShadow:true})[0]);
    assert.equal(new Set(frames.map(f=>f.signature)).size,4);
    assert(frames.every(f=>f.vector.crawl));
    assert.equal(context.art.layers(kind,'crawl',6,{noShadow:true,reduced:true})[0].vector.step,0);
  }
  assert(!context.art.canCrawl('totoro'));
});
test('a slow walker turns once at each endpoint and leaves the old two-pixel trap',()=>{
  const context=createContext({});new Script(fs.readFileSync(new URL('../src/anime-pets.js',import.meta.url),'utf8')+';globalThis.art=animePets;').runInContext(context);
  let next=context.art.bounceStep(99.9,1,0,100,.65);assert.equal(next.dir,-1);assert.equal(next.x,100);
  for(let i=0;i<12;i++){next=context.art.bounceStep(next.x,next.dir,0,100,.65);assert.equal(next.dir,-1);}
  assert(next.x<93);
  next=context.art.bounceStep(.1,-1,0,100,.65);assert.equal(next.dir,1);
  for(let i=0;i<12;i++){next=context.art.bounceStep(next.x,next.dir,0,100,.65);assert.equal(next.dir,1);}
  assert(next.x>7);
  assert.equal(context.art.bounceStep(1,1,1,1,.65).edge,null);
});
test('a pet sleeps at the opposite endpoint, wakes and returns to the starting endpoint',()=>{
  const context=createContext({});new Script(fs.readFileSync(new URL('../src/anime-pets.js',import.meta.url),'utf8')+';globalThis.art=animePets;').runInContext(context);
  for(const initial of [0,100]){
    const state={};let x=initial,dir=initial===0?1:-1,guard=0;
    while(state.phase!=='sleep'&&++guard<1000){const r=context.art.stepPatrol(state,{x,dir,lo:0,hi:100,dt:100,speed:1.2});x=r.x;dir=r.dir;}
    assert.equal(x,100-initial);assert.equal(state.legs,1);assert.equal(state.sleepLeftMs,state.walkMs);assert.equal(dir,initial===0?-1:1);
    const duration=state.sleepMs;let elapsed=0;
    while(state.phase==='sleep'&&elapsed<duration+1000){const r=context.art.stepPatrol(state,{x,dir,lo:0,hi:100,dt:100,speed:1.2});x=r.x;dir=r.dir;elapsed+=100;}
    guard=0;while(state.phase!=='sleep'&&++guard<1000){const r=context.art.stepPatrol(state,{x,dir,lo:0,hi:100,dt:100,speed:1.2});x=r.x;dir=r.dir;}
    assert.equal(x,initial);assert.equal(state.legs,1);assert.equal(state.sleepMs,state.walkMs);
  }
});
test('crab avoidance predicts an encounter, crouches before takeoff and lands beyond the crab',()=>{
  const context=createContext({});new Script(fs.readFileSync(new URL('../src/anime-pets.js',import.meta.url),'utf8')+';globalThis.art=animePets;').runInContext(context);
  for(const dir of [1,-1]){
    const start=dir===1?0:240,crabX=start+dir*90,v=-dir*10;
    const hop=context.art.planCrabHop({x:start,dir,lo:0,hi:240,crabs:[{id:'crab',x:crabX,v}]});
    assert.equal(hop.kind,'hop');assert((hop.endX-(crabX+v*1.22))*dir>=40);
    let frame,lowest=0;const phases=new Set();
    for(let i=0;i<80;i++){
      frame=context.art.sampleCrabHop(hop,20);phases.add(frame.pose);lowest=Math.min(lowest,frame.y);
      if(hop.elapsed<320){assert.equal(frame.y,0);assert.equal(frame.pose,'jumpCrouch');}
      const crabNow=crabX+v*hop.elapsed/1000;
      if(Math.abs(frame.x-crabNow)<30)assert(frame.y<-20,'feet did not clear the crab');
      if(frame.done)break;
    }
    assert(phases.has('jumpCrouch')&&phases.has('jumpLaunch')&&phases.has('jumpAir')&&phases.has('jumpLand'));
    assert(lowest<-40);assert(frame.done);assert.equal(frame.y,0);assert.equal(frame.rot,0);assert.equal(frame.x,hop.endX);
  }
  assert.equal(context.art.planCrabHop({x:0,dir:1,lo:0,hi:240,crabs:[{id:'far',x:220,v:-10}]}),null);
  assert.equal(context.art.planCrabHop({x:0,dir:1,lo:0,hi:240,crabs:[{id:'away',x:90,v:20}]}),null);
  assert.equal(context.art.planCrabHop({x:150,dir:1,lo:0,hi:240,crabs:[{id:'edge',x:235,v:-10}]}).kind,'yield');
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
