/* Zcode Prism · GPL-3.0-only · Synthetic transport, ephemeral signing key and private test home. */
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createPublicKey,generateKeyPairSync,sign} from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {execFile} from 'node:child_process';
import {promisify} from 'node:util';
import {BASE_VERSION,UI_PARTS,compileRuntimeBundle} from '../src/update-compiler.mjs';
import {ZCODE_PARTS,runtimeBundle} from '../src/bundle.mjs';
import {UI_PARTS as VENDOR_PARTS} from '../prism/src/runtime/bundle-compiler.mjs';
import {ASSET,PROJECT,LIMIT,payloadFor,verifyPackage,digest,compare} from '../src/updates/release.mjs';
import {download,latest} from '../src/updates/github.mjs';
import {createUpdater,resetUi} from '../src/updates/service.mjs';
import {getPaths} from '../prism/src/config/store.mjs';

const keys=generateKeyPairSync('ec',{namedCurve:'P-256'});
const verify=(raw,v)=>verifyPackage(raw,v,keys.publicKey);
const next='8001.0.1', second='8001.0.2';
const source=name=>fs.readFileSync(new URL(name.startsWith('zcode/')?'../src/'+name.slice(6):'../prism/src/runtime/'+name,import.meta.url),'utf8');
const files=Object.fromEntries(UI_PARTS.map(name=>[name,source(name)]));
function seal(payload) {
  const signature=sign('sha256',Buffer.from(payload),{key:keys.privateKey,dsaEncoding:'ieee-p1363'}).toString('base64');
  return JSON.stringify({payload,signature});
}
const raw=seal(payloadFor(next,files));
function home(t) {
  const dir=fs.mkdtempSync(path.join(os.tmpdir(),'zcode-prism-update-'));
  // The vendored store honours ZCODE_PRISM_DATA_DIR ahead of the requested home; clear it so nothing reaches the real profile.
  const previous=process.env.ZCODE_PRISM_DATA_DIR;delete process.env.ZCODE_PRISM_DATA_DIR;
  t.after(()=>{
    if(previous!==undefined)process.env.ZCODE_PRISM_DATA_DIR=previous;
    const resolved=path.resolve(dir);assert(resolved.startsWith(path.resolve(os.tmpdir())+path.sep)&&path.basename(resolved).startsWith('zcode-prism-update-'));
    fs.rmSync(resolved,{recursive:true,force:true});
  });
  return dir;
}
const meta=(version,data)=>({tag_name:'v'+version,draft:false,prerelease:false,
  assets:[{name:ASSET,id:42,state:'uploaded',digest:digest(data),size:Buffer.byteLength(data),url:'https://invalid.example/ignore'}]});
function fixture(t,version=next,data=raw) {
  const dir=home(t),calls=[],states=[];
  const request=async(url,opts)=>{
    calls.push(url);
    assert.equal(opts.redirect,'manual');
    assert.equal(opts.credentials,'omit');
    assert.equal(Object.keys(opts.headers).some(x=>/authorization|cookie/i.test(x)),false);
    return url.endsWith('/latest')?Response.json(meta(version,data)):new Response(data);
  };
  const args={homeDir:dir,request,verify,notify:s=>states.push(s.phase)};
  return {args,calls,states,dir,service:createUpdater(args),entry:{}};
}
async function stage(f,version=next){
  await f.service.command(f.entry,{action:'check'});
  assert.equal(f.service.state().phase,'available');
  await f.service.command(f.entry,{action:'install',version});
  assert.equal(f.service.pending,true);
}

test('the release identity names this repository and the committed publisher key is a P-256 public key',()=>{
  assert.equal(PROJECT,JSON.parse(fs.readFileSync(new URL('../project.json',import.meta.url),'utf8')).repository);
  assert.match(PROJECT,/^[A-Za-z0-9-]+\/[A-Za-z0-9._-]+$/);
  assert.ok(!PROJECT.startsWith('PENDING/')&&PROJECT!=='XiGuaOhh/codex-prism');
  assert.equal(ASSET,'zcode-prism-ui.json');
  assert.deepEqual(UI_PARTS,[...VENDOR_PARTS,...ZCODE_PARTS.map(n=>'zcode/'+n)]);
  const key=createPublicKey(fs.readFileSync(new URL('../src/updates/publisher.pub',import.meta.url)));
  assert.equal(key.asymmetricKeyType,'ec');
  assert.equal(key.asymmetricKeyDetails.namedCurve,'prime256v1');
});
test('update verification binds the signature to project, trusted key, version and the exact UI list',()=>{
  const ui=verify(raw,next);
  assert.ok(Object.isFrozen(ui.files));
  assert.ok(compare('1.10.1','1.9.12')>0);
  assert.throws(()=>compare('1.0.0-rc','0.0.0'));
  assert.throws(()=>verifyPackage(raw,next),/signature/);
  assert.throws(()=>verify(raw,second),/identity/);
  assert.throws(()=>verify(raw.replace(next,second)),/signature/);
  assert.throws(()=>verify(seal(payloadFor(next,files).replace(PROJECT,'Other/Other'))),/identity/);
  assert.throws(()=>verify(seal(payloadFor(next,{...files,'../daemon.mjs':'bad'}))),/incompatible/);
  assert.throws(()=>verify(seal(payloadFor(next,Object.fromEntries(Object.entries(files).filter(([n])=>n!=='zcode/zcode-adapter.js'))))),/incompatible/);
  assert.throws(()=>verify(' '.repeat(LIMIT+1)),/limit/);
  assert.ok(compileRuntimeBundle(undefined,ui).script.includes(next));
});
test('only the signed ZCode views change. The compiler, daemon and host protocol always come from the installation',()=>{
  const marked={...files,'zcode/zcode-views.js':files['zcode/zcode-views.js']+'\n// UI-HOT-UPDATE-MARK\n'};
  const ui=verify(seal(payloadFor(next,marked)),next);
  assert.ok(compileRuntimeBundle(undefined,ui).script.includes('UI-HOT-UPDATE-MARK'));
  assert.ok(!runtimeBundle().includes('UI-HOT-UPDATE-MARK'));
  assert.ok(!Object.keys(ui.files).some(n=>/daemon|bundle|update-compiler|host\.mjs/.test(n)));
});
test('only manual checks query the fixed public repository. Confirmation and the actual window are required',async t=>{
  const f=fixture(t);
  await f.service.command(f.entry,{action:'install',version:next});
  await f.service.command(f.entry,{action:'unknown'});
  assert.deepEqual(f.calls,[]);
  await Promise.all([1,2].map(()=>f.service.command(f.entry,{action:'check',url:'https://invalid.example'})));
  assert.deepEqual(f.calls,['https://api.github.com/repos/'+PROJECT+'/releases/latest']);
  assert.equal(f.service.ui,null);
  await f.service.command(f.entry,{action:'install',version:second});
  assert.equal(f.service.state().phase,'expired');
  assert.equal(f.calls.length,1);
  await stage(f);
  assert.equal(f.calls.at(-1),'https://api.github.com/repos/'+PROJECT+'/releases/assets/42');
  await f.service.apply([],()=>assert.fail());
  assert.equal(f.service.state().phase,'interrupted');
  assert.equal(f.service.ui,null);
});
test('atomic multi-window update survives restart, supports a single offline rollback and leaves settings intact',async t=>{
  const f=fixture(t);
  const paths=getPaths(f.dir);
  fs.mkdirSync(paths.root);
  fs.writeFileSync(paths.configFile,'unchanged');
  await stage(f);
  const applied=[];
  await f.service.apply([f.entry,{}],async(e,ui)=>applied.push(ui.version));
  assert.deepEqual(applied,[next,next]);
  const restored=createUpdater(f.args);
  assert.equal(restored.state().current,next);
  assert.equal(restored.state().previous,BASE_VERSION);
  await restored.command(f.entry,{action:'rollback',version:BASE_VERSION,current:next});
  await restored.apply([f.entry],async(e,ui)=>assert.equal(ui,null));
  assert.equal(restored.state().phase,'rolledBack');
  assert.equal(createUpdater(f.args).state().current,BASE_VERSION);
  assert.equal(restored.state().previous,null);
  assert.equal(f.calls.length,2);
  assert.equal(fs.readFileSync(paths.configFile,'utf8'),'unchanged');
});
test('second update can roll back to the first signed version. Corrupt cache falls back to the installation',async t=>{
  const f=fixture(t);
  await stage(f);
  await f.service.apply([f.entry],async()=>{});
  const newer=seal(payloadFor(second,files));
  f.service=createUpdater({...f.args,request:async url=>url.endsWith('/latest')?Response.json(meta(second,newer)):new Response(newer)});
  await stage(f,second);
  await f.service.apply([f.entry],async()=>{});
  assert.equal(f.service.state().previous,next);
  await f.service.command(f.entry,{action:'rollback',version:next,current:second});
  await f.service.apply([f.entry],async()=>{});
  assert.equal(createUpdater(f.args).state().current,next);
  const file=path.join(getPaths(f.dir).root,'ui-update.json');
  fs.writeFileSync(file,fs.readFileSync(file,'utf8').replace(next,second));
  const recovered=createUpdater(f.args);
  assert.equal(recovered.ui,null);
  assert.equal(recovered.state().phase,'recovery');
});
test('switch failure restores both touched windows, including the faulting one, and commits nothing',async t=>{
  const f=fixture(t);
  await stage(f);
  const order=[],other={};
  await f.service.apply([f.entry,other],async(e,ui)=>{
    order.push([e===other,!!ui]);
    if(e===other&&ui)throw Error('failed to boot');
  });
  assert.deepEqual(order,[[false,true],[true,true],[false,false],[true,false]]);
  assert.equal(f.service.state().phase,'interrupted');
  assert.equal(createUpdater(f.args).ui,null);
});
test('offline, missing release, throttling, malformed source and stale offers are recoverable',async t=>{
  const f=fixture(t);
  for(const [response,status] of [[404,'unpublished'],[429,'rate'],[500,'download'],[0,'network']]){
    const s=createUpdater({...f.args,request:async()=>{if(!response)throw Error();return new Response(null,{status:response});}});
    await s.command(f.entry,{action:'check'});
    assert.equal(s.state().phase,status);
  }
  const corrupt=fixture(t,next,seal(payloadFor(next,{...files,'runtime-entry.js':'let = )'})));
  await corrupt.service.command(corrupt.entry,{action:'check'});
  await corrupt.service.command(corrupt.entry,{action:'install',version:next});
  assert.equal(corrupt.service.state().phase,'rejected');
  let now=1;
  const s=createUpdater({...f.args,now:()=>now});
  await s.command(f.entry,{action:'check'});
  now+=610000;
  await s.command(f.entry,{action:'install',version:next});
  assert.equal(s.state().phase,'expired');
  assert.equal(f.calls.length,1);
});
test('a manual update tolerates one transient gateway failure within the original deadline',async t=>{
  const calls=[];
  const request=async(url,init)=>{
    calls.push({url,signal:init.signal});
    if(calls.length%2) return new Response(null,{status:502});
    return url.endsWith('/latest') ? Response.json(meta(next,raw)) : new Response(raw);
  };
  const s=createUpdater({homeDir:home(t),verify,request});
  const entry={};
  await s.command(entry,{action:'check'});
  assert.equal(s.state().phase,'available');
  assert.equal(calls.length,2);
  await s.command(entry,{action:'install',version:next});
  assert.equal(s.pending,true);
  assert.equal(calls.length,4);
  for(const i of [0,2]){
    assert.equal(calls[i].url,calls[i+1].url);
    assert.equal(calls[i].signal,calls[i+1].signal);
  }
  let count=0;
  await assert.rejects(latest(async()=>{count++;return new Response(null,{status:503})}),/download/);
  assert.equal(count,2);
});
test('manual checks distinguish a newer local UI, timeouts and access refusals',async t=>{
  const entry={};
  // Only an exhausted budget reaches the public release pages; timeouts and refusals stop at the API.
  for(const [request,status,calls] of [
    [async()=>{throw new DOMException('Aborted','TimeoutError')},'timeout',1],
    [async()=>new Response(null,{status:403}),'denied',1],
    [async()=>new Response(null,{status:403,headers:{'x-ratelimit-remaining':'0'}}),'rate',2],
  ]){
    let count=0;
    const s=createUpdater({homeDir:home(t),request:()=>{count++;return request()}});
    await s.command(entry,{action:'check'});
    assert.equal(s.state().phase,status);assert.equal(count,calls);
    assert.equal(s.state().current,BASE_VERSION);
  }
  const old=fixture(t,'0.0.1');
  await old.service.command(old.entry,{action:'check'});
  assert.equal(old.service.state().published,'0.0.1');
  assert.equal(old.service.state().base,BASE_VERSION);
  assert.equal(old.service.state().available,null);
});
test('GitHub release requests reject draft builds, cross-origin redirect chains and truncated payloads',async()=>{
  const m=meta(next,raw);
  await assert.rejects(latest(async()=>Response.json({...m,prerelease:true})),/incompatible/);
  await assert.rejects(latest(async()=>Response.json({...m,draft:true})),/incompatible/);
  assert.equal((await latest(async()=>Response.json({...m,assets:[]}))).manual,true);
  const asset=m.assets[0];
  for(const dest of ['https://invalid.example/x','http://release-assets.githubusercontent.com/a','https://release-assets.githubusercontent.com:444/x']){
    await assert.rejects(download(asset,async()=>Response.redirect(dest,302)),/redirect/);
  }
  await assert.rejects(download(asset,async()=>new Response('short')),/integrity/);
  await assert.rejects(download({...asset,size:2},async()=>new Response('too large')),/limit/);
  let calls=0;
  assert.equal(await download(asset,async()=>++calls===1?Response.redirect('https://release-assets.githubusercontent.com/test',302):new Response(raw)),raw);
  assert.equal(calls,2);
});
test('an exhausted API budget falls back to the public release pages. The pinned signature stays the gate',async t=>{
  const page='https://github.com/'+PROJECT+'/releases/download/v'+next+'/'+ASSET,calls=[];
  const request=async(url,opts={})=>{
    calls.push([url,opts.method||'GET']);
    if(url.startsWith('https://api.github.com/'))return new Response(null,{status:403,headers:{'x-ratelimit-remaining':'0'}});
    if(url.endsWith('/releases/latest'))return new Response(null,{status:302,headers:{location:'https://github.com/'+PROJECT+'/releases/tag/v'+next}});
    if(url===page)return new Response(null,{status:302,headers:{location:'https://release-assets.githubusercontent.com/asset?sig=1'}});
    if(url.startsWith('https://release-assets.githubusercontent.com/'))return opts.method==='HEAD'?new Response(null,{status:200,headers:{'content-length':String(Buffer.byteLength(raw))}}):new Response(raw);
    throw Error('unexpected '+url);
  };
  const s=createUpdater({homeDir:home(t),request,verify}),entry={};
  await s.command(entry,{action:'check'});
  assert.equal(s.state().phase,'available');assert.equal(s.state().available,next);
  await s.command(entry,{action:'install',version:next});
  assert.equal(s.pending,true);
  await s.apply([entry],async()=>{});
  assert.equal(s.state().phase,'installed');assert.equal(s.ui.version,next);
  // API lookup, page lookup, two HEADs, then the download through the same single storage redirect.
  assert.deepEqual(calls.map(c=>c[1]),['GET','GET','HEAD','HEAD','GET','GET']);
  assert.ok(calls.every(([url])=>url.startsWith('https://api.github.com/')||url.startsWith('https://github.com/'+PROJECT+'/')||url.startsWith('https://release-assets.githubusercontent.com/')));
  // The same pages serving a tampered package are rejected exactly like a tampered API response.
  const tampered=createUpdater({homeDir:home(t),verify,request:(url,opts)=>url.startsWith('https://release-assets.githubusercontent.com/')&&opts.method!=='HEAD'?Promise.resolve(new Response(raw.replace(next,second))):request(url,opts)});
  await tampered.command(entry,{action:'check'});
  assert.equal(tampered.state().phase,'available');
  await tampered.command(entry,{action:'install',version:next});
  assert.equal(tampered.state().phase,'rejected');assert.equal(tampered.ui,null);
});
test('the page fallback refuses foreign redirects and tag pages, and other API errors never reach it',async()=>{
  const asset={version:next,web:true,size:Buffer.byteLength(raw)};
  for(const dest of ['https://invalid.example/x','http://release-assets.githubusercontent.com/a','https://release-assets.githubusercontent.com:444/x']){
    await assert.rejects(download(asset,async()=>Response.redirect(dest,302)),/redirect/);
  }
  await assert.rejects(download(asset,async()=>new Response('short')),/integrity/);
  for(const location of ['https://github.com/'+PROJECT+'/releases','https://github.com/Other/Other/releases/tag/v'+next,'https://invalid.example/'+PROJECT+'/releases/tag/v'+next]){
    await assert.rejects(latest(async url=>url.startsWith('https://api.github.com/')?new Response(null,{status:429}):new Response(null,{status:302,headers:{location}})),/unpublished/);
  }
  await assert.rejects(latest(async url=>url.startsWith('https://api.github.com/')?new Response(null,{status:429}):new Response(null,{status:429})),/rate/);
  const calls=[];
  await assert.rejects(latest(async url=>{calls.push(url);return new Response(null,{status:404});}),/unpublished/);
  assert.deepEqual(calls,['https://api.github.com/repos/'+PROJECT+'/releases/latest']);
  assert.equal((await latest(async url=>url.startsWith('https://api.github.com/')?new Response(null,{status:429}):url.endsWith('/releases/latest')?new Response(null,{status:302,headers:{location:'https://github.com/'+PROJECT+'/releases/tag/v'+next}}):new Response(null,{status:404}))).manual,true);
});
test('a rate-limited asset API falls back to the public download link and still checks the API digest',async()=>{
  const asset={version:next,id:42,size:Buffer.byteLength(raw),digest:digest(raw)};
  const page='https://github.com/'+PROJECT+'/releases/download/v'+next+'/'+ASSET;
  const request=async url=>{
    if(url.startsWith('https://api.github.com/'))return new Response(null,{status:429});
    if(url===page)return new Response(null,{status:302,headers:{location:'https://objects.githubusercontent.com/asset'}});
    return new Response(raw);
  };
  assert.equal(await download(asset,request),raw);
  await assert.rejects(download({...asset,digest:digest('other')},request),/integrity/);
});
test('recovery bypasses a broken UI and preserves settings and the cached bytes in a backup',t=>{
  const dir=home(t),p=getPaths(dir);
  fs.mkdirSync(p.root);
  assert.equal(resetUi(dir),false);
  fs.writeFileSync(path.join(p.root,'ui-update.json'),'bad-cache');
  fs.writeFileSync(p.configFile,'saved-settings');
  assert.equal(resetUi(dir),true);
  const backup=fs.readdirSync(p.root).find(f=>f.endsWith('.bak'));
  assert.equal(fs.readFileSync(path.join(p.root,backup),'utf8'),'bad-cache');
  assert.equal(fs.readFileSync(p.configFile,'utf8'),'saved-settings');
  assert.equal(createUpdater({homeDir:dir}).state().phase,'idle');
});
test('reset-ui clears a cached UI from the data directory without starting a daemon',async t=>{
  const dir=home(t),cache=path.join(dir,'ui-update.json');
  fs.writeFileSync(cache,'bad-cache');
  const run=async()=>JSON.parse((await promisify(execFile)(process.execPath,[path.resolve('bin/zcode-prism.mjs'),'reset-ui'],{env:{...process.env,ZCODE_PRISM_DATA_DIR:dir},encoding:'utf8',windowsHide:true})).stdout);
  const first=await run();
  assert.equal(first.ok,true);assert.equal(first.reset,true);assert.equal(first.restartRequested,false);
  assert.equal(fs.existsSync(cache),false);
  assert.equal(fs.readFileSync(fs.readdirSync(dir).map(f=>path.join(dir,f)).find(f=>f.endsWith('.bak')),'utf8'),'bad-cache');
  assert.equal(fs.existsSync(path.join(dir,'daemon.pid')),false);
  const second=await run();
  assert.equal(second.reset,false);
});
test('offer download failure is distinct from a signature error. An older release does not downgrade the UI',async t=>{
  const f=fixture(t);
  const request=async url=>{
    if(url.endsWith('/latest'))return Response.json(meta(next,raw));
    throw Error('Offline');
  };
  const s=createUpdater({...f.args,request});
  await s.command(f.entry,{action:'check'});
  await s.command(f.entry,{action:'install',version:next});
  assert.equal(s.state().phase,'download');
  const old=fixture(t,'0.0.1');
  await old.service.command(old.entry,{action:'check'});
  assert.equal(old.service.state().phase,'current');
  assert.equal(old.calls.length,1);
});
