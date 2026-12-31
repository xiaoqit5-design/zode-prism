import {readPetAssets} from '../src/pet-assets.mjs';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import {generateKeyPairSync,sign} from 'node:crypto';
import { spawn } from 'node:child_process';
import { pathToFileURL } from 'node:url';
import { Session, bindingName } from '../src/cdp.mjs';

const browser=[process.env.ZCODE_PRISM_TEST_BROWSER,'C:/Program Files/Google/Chrome/Application/chrome.exe','C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe'].find(p=>p&&fs.existsSync(p));
test('real daemon + isolated Chromium: original dock, scenes, gallery, video, pets, restore and cleanup',{skip:!browser,timeout:120000},async()=>{
  const temp=fs.mkdtempSync(path.join(os.tmpdir(),'zcode-prism-test-')),data=path.join(temp,'data');
  process.env.ZCODE_PRISM_DATA_DIR=data;
  const {runDaemon}=await import('../src/daemon.mjs');
  const {runtimeBundle}=await import('../src/bundle.mjs');
    const {readConfig}=await import('../src/config.mjs');
    // A signed UI package from an ephemeral key, served by a synthetic GitHub transport instead of the network.
    const {UI_PARTS,BASE_VERSION}=await import('../src/update-compiler.mjs');
    const {digest,payloadFor,verifyPackage}=await import('../src/updates/release.mjs');
    const keys=generateKeyPairSync('ec',{namedCurve:'P-256'}),next='8001.0.1';
    const part=n=>fs.readFileSync(new URL(n.startsWith('zcode/')?'../src/'+n.slice(6):'../prism/src/runtime/'+n,import.meta.url),'utf8');
    const files=Object.fromEntries(UI_PARTS.map(n=>[n,part(n)]));
    files['zcode/zcode-views.js']=files['zcode/zcode-views.js'].replace("heading('Zcode Prism',el('span','metric',","heading('Zcode Prism',el('span','metric','UI-HOT-UPDATE-MARK'),el('span','metric',");
    assert.notEqual(files['zcode/zcode-views.js'],part('zcode/zcode-views.js'));
    const payload=payloadFor(next,files),signed=JSON.stringify({payload,signature:sign('sha256',Buffer.from(payload),{key:keys.privateKey,dsaEncoding:'ieee-p1363'}).toString('base64')});
    const release={tag_name:'v'+next,draft:false,prerelease:false,assets:[{name:'zcode-prism-ui.json',id:42,state:'uploaded',digest:digest(signed),size:Buffer.byteLength(signed)}]};
    const updater={request:async url=>url.endsWith('/latest')?Response.json(release):new Response(signed),verify:(raw,v)=>verifyPackage(raw,v,keys.publicKey)};
  const profile=path.join(temp,'profile'),html=path.join(temp,'out/renderer/index.html');fs.mkdirSync(path.dirname(html),{recursive:true});
  fs.writeFileSync(html,`<!doctype html><html class="dark" lang="zh-CN"><meta charset="utf-8"><title>ZCode test fixture</title><style>
    *{box-sizing:border-box}body{margin:0;font:15px Segoe UI;color:var(--color-foreground,#eee);background:var(--color-background,#19191f)}
    #root,[data-workspace-shell]{display:flex;height:100vh;width:100%}aside{width:235px;background:var(--color-sidebar,#222228);padding:28px;border-right:1px solid #ffffff12}
    [data-workspace-conversation-frame]{flex:1;min-width:0;position:relative;display:flex;flex-direction:column}header{height:48px;flex-shrink:0;padding:12px 24px}main{flex:1;min-height:0;position:relative;padding:54px;background:var(--color-background,#19191f);display:flex;flex-direction:column;justify-content:center}
    h1{font-size:34px;font-weight:500}small{color:#9690aa}.card{padding:24px;border:1px solid #ffffff18;border-radius:16px;margin:20px 0;background:var(--color-card,#25252b)}
    [data-testid=v4-composer]{position:relative;width:100%;margin-top:80px}[data-composer-layout]{position:relative;background:var(--color-input,#29292f);border:1px solid #ffffff20;border-radius:18px;padding:18px}[contenteditable]{min-height:70px;outline:0}
    .fixture-toolbar{display:flex;align-items:center;gap:12px;margin-top:12px}.fixture-leading{flex:1;min-width:0}.fixture-trailing,.fixture-model-slot{display:flex;align-items:center;gap:4px;flex-shrink:0}.fixture-model-slot{overflow:hidden;min-width:0}.fixture-toolbar button{height:28px;border:0;color:inherit;background:transparent;border-radius:8px;font:12px Segoe UI;padding:0 6px}.fixture-toolbar [data-testid=chat-context-usage-trigger]{width:28px;padding:0}
  </style><div id="root"><div data-workspace-shell="true"><aside data-testid="sidebar" data-workspace-sidebar-panel="true"><strong>◈ ZCode</strong><p style="margin-top:60px">＋ 新建对话</p><small>最近的项目</small><p>Zcode Prism</p><p>我的工作空间</p></aside><section data-workspace-conversation-frame="true"><header data-testid="workspace-header">工作空间</header><main><small>WORKSPACE / APPEARANCE</small><h1>让工作空间，多一点灵感。</h1><p>Prism Dock · 光学界面 · 动静态壁纸 · 像素伙伴</p><div class="card">隔离环境预览，不包含真实聊天内容。</div><div data-testid="v4-composer"><form><div data-composer-layout="stacked"><div><div data-testid="v4-composer-input" data-lexical-editor="true" contenteditable="true"></div></div></div></form></div></main></section></div></div></html>`);
  const child=spawn(browser,['--headless=new','--disable-gpu','--no-first-run','--no-default-browser-check',`--user-data-dir=${profile}`,'--remote-debugging-port=0','--remote-debugging-address=127.0.0.1','--window-size=1360,1000',pathToFileURL(html).href],{stdio:'ignore',windowsHide:true});
  let s,daemonJob;
  const wait=async(fn,message)=>{for(let i=0;i<150;i++){if(await fn())return;await new Promise(r=>setTimeout(r,100));}const extra=s?await s.evaluate(`(()=>{const v=document.querySelector('#zcode-prism-wallpaper-layer video');return {config:window.__zcodePrism?.inspect().config.wallpaper,video:v&&{src:v.src,ready:v.readyState,error:v.error?.message}}})()`).catch(()=>null):null;throw new Error(message+' '+JSON.stringify(extra));};
  try{
    const portFile=path.join(profile,'DevToolsActivePort');await wait(()=>fs.existsSync(portFile),'browser did not start');
    const port=+fs.readFileSync(portFile,'utf8').split('\n')[0];
    const inspect=async()=>{const list=await(await fetch(`http://127.0.0.1:${port}/json/list`)).json();return {running:true,port,pages:list.filter(t=>t.url===pathToFileURL(html).href)};};
    let target;await wait(async()=>{target=(await inspect()).pages[0];return target;},'fixture did not load');
    s=new Session(target.webSocketDebuggerUrl,port);await s.connect();
    // Chrome lists a target as soon as navigation commits; the fixture DOM may still be parsing.
    await wait(()=>s.evaluate(`document.readyState!=='loading' && !!document.querySelector('[data-testid="v4-composer"]')`).catch(()=>false),'fixture DOM did not finish parsing');
    // A typed projection and local diagnostic reader model the observed ZCode 4.2 contract.
    await s.evaluate(`(()=>{
      const owner=document.querySelector('[data-testid="v4-composer"]');owner.closest('section').setAttribute('data-session-pane-root','');owner.closest('section').setAttribute('data-session-id','fixture-a');
      const meter=document.createElement('button');meter.type='button';meter.dataset.testid='chat-context-usage-trigger';meter.setAttribute('aria-label','上下文已用 250,000 / 总量 1,000,000');meter.textContent='◔';
      const toolbar=document.createElement('div');toolbar.className='fixture-toolbar';toolbar.innerHTML='<div class="fixture-leading" data-composer-leading-actions="true"><button type="button">＋</button></div><div class="fixture-trailing" data-composer-trailing-actions="true"><span class="fixture-model-slot"></span><button type="button" aria-label="麦克风">🎙</button><button type="button" aria-label="发送">↑</button></div>';
      const slot=toolbar.querySelector('.fixture-model-slot'),model=document.createElement('button');model.type='button';model.dataset.testid='chat-model-select-trigger';model.textContent='GLM-5.4 高';model.onclick=()=>window.fixtureModelClicks=(window.fixtureModelClicks||0)+1;slot.append(meter,model);owner.querySelector('[data-composer-layout]').append(toolbar);
      const workspace=document.querySelector('[data-workspace-shell]'),windowShell=document.createElement('div');windowShell.className='h-dvh bg-background-win-alt';windowShell.style.cssText='display:flex;width:100%;height:100%;background:var(--color-background-win-alt,#20232a)';workspace.before(windowShell);windowShell.append(workspace);
      const usage={contextWindow:{usedTokens:250000,maxTokens:1000000,cache:{inputTokens:1200,cacheReadTokens:900,totalInputTokens:10000,totalCacheReadTokens:8000}},cumulative:{outputTokens:0}};
      const makeStore=(key,u)=>({state:{snapshot:{sessionId:key,usage:u,control:{phase:'idle',canStop:false}}},listeners:new Set(),getState(){return this.state;},subscribe(fn){this.listeners.add(fn);return()=>this.listeners.delete(fn);},emit(u){this.state={snapshot:{...this.state.snapshot,usage:u}};this.listeners.forEach(f=>f());}});
      const a=makeStore('fixture-a',usage);let calls=0,defer=false,pendingResolve;
      const agent={async readSessionDebug({sessionId}){calls++;if(defer&&sessionId==='fixture-a')return new Promise(r=>pendingResolve=r);return {rounds:[{recordedAt:Date.now(),requestIndex:3,tokensPerSecond:sessionId==='fixture-b'?12:40,usage:{inputTokens:1200,cachedInputTokens:900,outputTokens:80}}],networkEntries:[{secret:'NEVER_DISPLAY_OR_STORE'}]};}};
      function attach(key,store){owner.closest('section').setAttribute('data-session-id',key);meter.__reactFiber$fixture={memoizedProps:{usage:store.state.snapshot.usage},return:{memoizedProps:{sessionId:key,workspacePath:'C:/fixture',projectionStore:store,services:{zcodeAgentService:agent}},return:null}};}
      attach('fixture-a',a);window.fixtureUsage={a,agent,attach,makeStore,get calls(){return calls;},defer(){defer=true;},resolveOld(){pendingResolve?.({rounds:[{recordedAt:Date.now(),tokensPerSecond:999,usage:{}}]});},get pending(){return !!pendingResolve;}};
    })()`);
    daemonJob=runDaemon(inspect,()=>0,{enginePlatform:'test',...updater});
    const E=code=>s.evaluate(code);
    await wait(()=>E(`!!window.__zcodePrism?.inspect().ready && !!document.getElementById('zcode-prism-dock-host')`),'dock did not mount');
    const Q=`document.getElementById('zcode-prism-dock-host').shadowRoot`;
    const click=label=>E(`${Q}.querySelector(${JSON.stringify('[aria-label='+JSON.stringify(label)+']')})?.click()`);
    await E(`window.dispatchEvent(new KeyboardEvent('keydown',{altKey:true,shiftKey:true,code:'KeyP',bubbles:true}))`);
    assert.equal(await E(`${Q}.querySelectorAll('.theme-card').length`),4);
    assert.equal(await E(`${Q}.querySelectorAll('.dock-rail button').length`),5);
    await wait(()=>E(`document.querySelector('[data-zp-metric="tps"] b')?.textContent==='40'`),'native TPS not rendered');
    const inline=await E(`(()=>{const b=document.querySelector('[data-zp-usage]'),m=document.querySelector('[data-testid="chat-model-select-trigger"]'),br=b.getBoundingClientRect(),mr=m.getBoundingClientRect();return {sameParent:b.parentElement===m.parentElement,adjacent:b.nextElementSibling===m,gap:mr.left-br.right,centerDelta:Math.abs(br.top+br.height/2-mr.top-mr.height/2),order:[...b.querySelectorAll(':scope>[data-zp-metric]')].map(n=>n.dataset.zpMetric),overflow:getComputedStyle(m.parentElement).overflowX}})()`);
    assert(inline.sameParent&&inline.adjacent);assert(inline.gap>=0&&inline.gap<=10);assert(inline.centerDelta<=1);assert.equal(inline.overflow,'visible');assert.deepEqual(inline.order,['cache','tps','context']);
    await E(`document.querySelector('[data-testid="v4-composer"]').style.width='400px';window.dispatchEvent(new Event('resize'))`);
    await wait(()=>E(`document.querySelector('[data-zp-usage]')?.dataset.zpSize==='tiny'`),'narrow toolbar did not compact');
    assert.equal(await E(`document.querySelector('[data-zp-usage]').nextElementSibling.dataset.testid`),'chat-model-select-trigger');
    await E(`document.querySelector('[data-testid="v4-composer"]').style.width='';window.dispatchEvent(new Event('resize'))`);
    await wait(()=>E(`document.querySelector('[data-zp-usage]')?.dataset.zpSize==='full'`),'toolbar did not restore full metrics');
    assert.equal(await E(`document.querySelector('[data-zp-metric="context"] b').textContent`),'25%');
    assert.equal(await E(`document.querySelector('[data-zp-metric="cache"] b').textContent`),'80%');
    assert.equal(await E(`document.querySelector('[data-composer-surface-variant]').textContent.includes('NEVER_DISPLAY_OR_STORE')`),false);
    await click('本次请求');await wait(()=>E(`document.querySelector('[data-zp-metric="cache"] b')?.textContent==='75%'`),'cache request scope not applied');
    await click('会话累计');
    await E(`${Q}.querySelector('[data-theme-key="warm"]').click()`);
    await wait(()=>readConfig().darkPalette==='warm','palette not saved');
    assert.equal(await E(`getComputedStyle(document.documentElement).getPropertyValue('--cp-bg').trim()`),'#141413');
    await E(`${Q}.querySelector('[data-tab="wallpaper"],button[aria-label="壁纸"]').click()`);
    assert.equal(await E(`${Q}.querySelectorAll('.scene-tile').length`),7,'original six scenes and Spectrum');
    await click('极光湾');await wait(()=>readConfig().wallpaper.scene==='aurora','scene not saved');
    await wait(()=>E(`document.querySelector('#zcode-prism-wallpaper-layer img')?.complete`),'scene not painted');
    await click('收藏 极光湾');await wait(()=>readConfig().wallpaper.favorites.includes('aurora'),'favorite not saved');
    await E(`(()=>{const el=${Q}.querySelector('input[aria-label="面板浓度"]');el.value=36;el.dispatchEvent(new Event('input'));el.dispatchEvent(new Event('change'));})()`);
    await wait(()=>readConfig().wallpaper.panelAlpha===36,'optics not saved');
    // Exactly one independent sidebar tint; the window ancestor must not stack another scrim.
    assert.equal(await E(`getComputedStyle(document.querySelector('[data-zcode-prism-window-surface]')).backgroundColor`),'rgba(0, 0, 0, 0)');
    const alpha=await E(`(()=>{const c=document.createElement('canvas');c.width=c.height=1;const x=c.getContext('2d');x.fillStyle=getComputedStyle(document.querySelector('[data-workspace-sidebar-panel]')).backgroundColor;x.fillRect(0,0,1,1);return x.getImageData(0,0,1,1).data[3]})()`);
    assert(alpha>=60&&alpha<=62,'sidebar should use its independent 24% tint, got alpha '+alpha);
    await click('外观');
    await E(`(()=>{const e=${Q}.querySelector('input[aria-label="侧栏浓度"]');e.value=12;e.dispatchEvent(new Event('input'));e.dispatchEvent(new Event('change'));})()`);
    await wait(()=>readConfig().wallpaper.sidebarAlpha===12,'sidebar setting not persisted');assert.equal(readConfig().wallpaper.panelAlpha,36);
    await click('隐藏原生上下文圆环');await wait(()=>E(`!!document.querySelector('[data-zcode-prism-native-ring-hidden]')`),'native ring toggle failed');
    await click('隐藏原生上下文圆环');
    for(const label of ['上下文胶囊','缓存命中率','输出速度 · TPS'])await click(label);
    await wait(()=>E(`!document.querySelector('[data-zp-usage]')`),'usage switches did not remove capsule');
    const beforeCalls=await E('window.fixtureUsage.calls');await new Promise(r=>setTimeout(r,1600));assert.equal(await E('window.fixtureUsage.calls'),beforeCalls);
    for(const label of ['上下文胶囊','缓存命中率','输出速度 · TPS'])await click(label);
    await wait(()=>E(`document.querySelector('[data-zp-metric="tps"] b')?.textContent==='40'`),'usage did not restore');
    // A late response from a previous pane must never become this pane's TPS.
    await new Promise(r=>setTimeout(r,1600));
    await E(`window.fixtureUsage.defer();window.fixtureUsage.a.emit({contextWindow:{usedTokens:260000,maxTokens:1000000,cache:{inputTokens:1300,cacheReadTokens:1000,totalInputTokens:11300,totalCacheReadTokens:9000}},cumulative:{outputTokens:0}})`);
    await wait(()=>E('window.fixtureUsage.pending'),'old request not started');
    await E(`document.querySelector('[data-session-pane-root]').setAttribute('data-session-id','fixture-b')`);
    await wait(()=>E(`document.querySelector('[data-zp-metric="tps"] b')?.textContent==='—'`),'old metrics must clear during a pane transition');
    await E(`(()=>{const f=window.fixtureUsage,b=f.makeStore('fixture-b',{contextWindow:{usedTokens:10000,maxTokens:100000,cache:{inputTokens:1000,cacheReadTokens:500,totalInputTokens:1000,totalCacheReadTokens:500}},cumulative:{outputTokens:0}});f.attach('fixture-b',b);f.b=b;})()`);
    await wait(()=>E(`document.querySelector('[data-zp-metric="tps"] b')?.textContent==='12'`),'session switch did not bind new native source');
    await E('window.fixtureUsage.resolveOld()');await new Promise(r=>setTimeout(r,100));
    assert.equal(await E(`document.querySelector('[data-zp-metric="tps"] b').textContent`),'12');
    assert.equal(await E(`document.querySelector('[data-zp-metric="context"] b').textContent`),'10%');
    assert.equal(await E('window.fixtureUsage.a.listeners.size'),0);
    await click('壁纸');
    // Actual renderer import and daemon chunk protocol, with persistent gallery storage.
    await E(`(()=>{const c=document.createElement('canvas');c.width=128;c.height=80;const x=c.getContext('2d');x.fillStyle='#6b9bc4';x.fillRect(0,0,128,80);const bytes=Uint8Array.from(atob(c.toDataURL().split(',')[1]),v=>v.charCodeAt(0));const dt=new DataTransfer();dt.items.add(new File([bytes],'test-wallpaper.png',{type:'image/png'}));const f=${Q}.querySelector('input[type="file"]');f.files=dt.files;f.dispatchEvent(new Event('change'));})()`);
    await wait(()=>readConfig().wallpaper.library.length===1,'image import failed');
    assert.equal(readConfig().wallpaper.name,'test-wallpaper.png');
    await wait(()=>E(`document.querySelector('#zcode-prism-wallpaper-layer img')?.src.startsWith('blob:')`),'import did not apply');
    await click('精选');await click('极光流光');
    await wait(()=>readConfig().wallpaper.file==='@spectrum','Spectrum selection not saved');
    await wait(()=>E(`document.querySelector('#zcode-prism-wallpaper-layer video')?.readyState>=2`),'Spectrum video did not decode');
    assert.equal(await E(`document.querySelector('#zcode-prism-wallpaper-layer video').muted`),true);
    assert.equal(await E(`document.querySelector('#zcode-prism-wallpaper-layer video').loop`),true);
    // Import a silent, locally generated WebM through the same UI, with no music.
    await E(`(async()=>{const c=document.createElement('canvas');c.width=64;c.height=64;const x=c.getContext('2d');const stream=c.captureStream(10),rec=new MediaRecorder(stream,{mimeType:'video/webm;codecs=vp8'}),chunks=[];rec.ondataavailable=e=>chunks.push(e.data);const done=new Promise(r=>rec.onstop=r);rec.start();for(let i=0;i<8;i++){x.fillStyle=i%2?'#89caaa':'#6ba0c4';x.fillRect(0,0,64,64);await new Promise(r=>setTimeout(r,100));}rec.stop();await done;stream.getTracks().forEach(t=>t.stop());const dt=new DataTransfer();dt.items.add(new File(chunks,'test-loop.webm',{type:'video/webm'}));const input=${Q}.querySelector('input[type=file]');input.files=dt.files;input.dispatchEvent(new Event('change'));})()`);
    await wait(()=>readConfig().wallpaper.library.length===2,'video import failed');
    assert.equal(readConfig().wallpaper.kind,'video');
    await wait(()=>E(`document.querySelector('#zcode-prism-wallpaper-layer video')?.readyState>=2`),'imported video did not decode');
    await click('本地');assert.equal(await E(`${Q}.querySelectorAll('.scene-tile').length`),2);
    // Pets use the original multi-actor rig, ornaments and interactive controls.
    await click('伙伴');assert.equal(await E(`${Q}.querySelectorAll('.portrait-button').length`),12);
    assert.equal(await E(`${Q}.querySelector('[aria-label="任务联动"]')===null`),true);
    await wait(()=>E(`!!document.querySelector('#zcode-prism-mascot-host canvas')`),'original companion rig not mounted');
    await click('双宠');await wait(()=>readConfig().mascot.group==='pair','pet group not saved');
    assert.equal(await E(`document.querySelectorAll('#zcode-prism-mascot-host canvas').length>=2`),true);
    await click('单只');
    for(const [kind,label]of [['shijiu','十九'],['xiaokui','小葵'],['xiaoxin','小新'],['xiaoman','小满'],['xiaohu','小虎'],['doraemon','哆啦A梦'],['pikachu','皮卡丘'],['totoro','龙猫']]){
      await click(label);await wait(()=>readConfig().mascot.species===kind,label+' selection not persisted');
      await wait(()=>E(`!!document.querySelector('[data-mascot-id="${kind}"] canvas')`),label+' actor not mounted');
      const pixels=await E(`(()=>{const c=document.querySelector('[data-mascot-id="${kind}"] canvas');return c.getContext('2d').getImageData(0,0,c.width,c.height).data.filter((v,i)=>i%4===3&&v>0).length})()`);
      assert(pixels>200,label+' sprite missing');
      await click('摸摸');await click('打个盹');
      if(['xiaohu','xiaoman','xiaokui','xiaoxin','shijiu'].includes(kind)){
        await click('试试跳跃');
        await wait(()=>E(`window.__zcodePrism.inspect().pets?.actors.some(a=>a.id==='${kind}'&&a.crabHop?.phase==='jumpCrouch')`),label+' did not prepare its jump');
        await wait(()=>E(`window.__zcodePrism.inspect().pets?.actors.some(a=>a.id==='${kind}'&&a.y< -15&&a.crabHop)`),label+' did not lift clear of the crab');
        await wait(()=>E(`window.__zcodePrism.inspect().pets?.actors.some(a=>a.id==='${kind}'&&!a.crabHop&&Math.abs(a.y)<.1)`),label+' did not land');
      }
    }
    await click('皮卡丘');await click('爬一会');
    await wait(()=>E(`window.__zcodePrism.inspect().pets?.actors.some(a=>a.id==='pikachu'&&a.pose==='crawl')`),'manual crawl did not start');
    const beforeCrawl=await E(`window.__zcodePrism.inspect().pets.actors.find(a=>a.id==='pikachu').x`);
    await new Promise(r=>setTimeout(r,700));
    assert.notEqual(await E(`window.__zcodePrism.inspect().pets.actors.find(a=>a.id==='pikachu').x`),beforeCrawl,'crawl must move across the rail');
    // Automatic movement starts after a short idle grace; it must not stop after 14 seconds.
    await E(`window.fixtureRealNow=performance.now.bind(performance);window.fixtureIdleOffset=20000;performance.now=()=>window.fixtureRealNow()+window.fixtureIdleOffset`);
    await wait(()=>E(`window.__zcodePrism.inspect().pets?.actors.some(a=>a.id==='pikachu'&&a.pose==='crawl'&&a.patrol)`),'automatic patrol did not start');
    const patrolBefore=await E(`window.__zcodePrism.inspect().pets.actors.find(a=>a.id==='pikachu').x`);
    await E('window.fixtureIdleOffset=35000');
    await new Promise(r=>setTimeout(r,650));
    const patrolAfter=await E(`window.__zcodePrism.inspect().pets.actors.find(a=>a.id==='pikachu')`);
    assert.equal(patrolAfter.pose,'crawl');assert.notEqual(patrolAfter.x,patrolBefore);assert(patrolAfter.patrol.legs<2);
    await E('performance.now=window.fixtureRealNow');
    await click('摸摸');await click('龙猫');
    await click('自由编队');await wait(()=>readConfig().mascot.customTeam,'custom team not enabled');
    for(const [kind,label]of [['doraemon','哆啦A梦'],['pikachu','皮卡丘'],['cat','紫猫']]){
      await click(label);
      await wait(()=>E(`window.__zcodePrism.inspect().config.mascot.lineup.includes('${kind}')`),label+' custom team not synchronized');
    }
    await wait(()=>readConfig().mascot.lineup.length===4,'four-character team failed');
    await click('Clawd');assert.equal(readConfig().mascot.lineup.length,4,'fifth character must be rejected');
    await click('紫猫');await wait(()=>readConfig().mascot.lineup.length===3,'remove custom member failed');
    for(const kind of ['doraemon','pikachu','totoro'])assert(readConfig().mascot.lineup.includes(kind));
    await wait(()=>E(`['doraemon','pikachu','totoro'].every(k=>document.querySelector('[data-mascot-id="'+k+'"] canvas'))`),'three anime companions not co-mounted');
    // 小虎 takes the fourth slot and every actor mounts together, then leaves the trio as it was.
    await click('小虎');await wait(()=>readConfig().mascot.lineup.length===4,'xiaohu not added to the team');
    await wait(()=>E(`['doraemon','pikachu','totoro','xiaohu'].every(k=>document.querySelector('[data-mascot-id="'+k+'"] canvas'))`),'four companions not co-mounted');
    assert.equal(await E(`document.querySelector('[data-mascot-id="xiaohu"]').getAttribute('aria-label')`),'小虎');
    await click('爬一会');
    const boundarySamples=[];
    for(let i=0;i<8;i++){await new Promise(r=>setTimeout(r,140));boundarySamples.push(await E(`window.__zcodePrism.inspect().pets.actors.map(a=>({id:a.id,x:a.x,direction:a.direction}))`));}
    const rightmost=boundarySamples[0].reduce((a,b)=>a.x>b.x?a:b).id;
    const trail=boundarySamples.map(frame=>frame.find(a=>a.id===rightmost));
    assert(Math.max(...trail.map(a=>a.x))-Math.min(...trail.map(a=>a.x))>3,'rightmost companion is stuck near the edge');
    assert(trail.slice(1).filter((a,i)=>a.direction!==trail[i].direction).length<=1,'rightmost companion repeatedly reversed at one edge');
    // Drag one of four companions all the way to the left, let go without
    // throwing it, then check the real pointer handler resumes an inward walk.
    await E(`${Q}.querySelector('.trigger').click()`);
    await new Promise(r=>setTimeout(r,700));
    const dragPoint=await E(`(()=>{const r=document.querySelector('[data-mascot-id="xiaohu"] canvas').getBoundingClientRect(),h=document.querySelector('#zcode-prism-mascot-host').getBoundingClientRect();for(const fx of [.5,.25,.75])for(const fy of [.65,.4,.8]){const x=r.left+r.width*fx,y=r.top+r.height*fy;if(document.elementFromPoint(x,y)?.closest('[data-mascot-id]')?.dataset.mascotId==='xiaohu')return {x,y,left:Math.max(1,h.left-40)};}return null;})()`);
    assert(dragPoint,'drag test could not hit the pet canvas after the panel closed');
    await s.send('Input.dispatchMouseEvent',{type:'mouseMoved',x:dragPoint.x,y:dragPoint.y});
    await s.send('Input.dispatchMouseEvent',{type:'mousePressed',button:'left',buttons:1,clickCount:1,x:dragPoint.x,y:dragPoint.y});
    await s.send('Input.dispatchMouseEvent',{type:'mouseMoved',button:'left',buttons:1,x:dragPoint.left,y:dragPoint.y});
    for(let i=0;i<7;i++){await new Promise(r=>setTimeout(r,35));await s.send('Input.dispatchMouseEvent',{type:'mouseMoved',button:'left',buttons:1,x:dragPoint.left+(i%2)*.1,y:dragPoint.y});}
    await new Promise(r=>setTimeout(r,70));
    await s.send('Input.dispatchMouseEvent',{type:'mouseReleased',button:'left',buttons:0,clickCount:1,x:dragPoint.left,y:dragPoint.y});
    await s.send('Input.dispatchMouseEvent',{type:'mouseMoved',x:2,y:2});
    await wait(()=>E(`window.__zcodePrism.inspect().pets.actors.some(a=>a.id==='xiaohu'&&a.pose==='crawl'&&a.patrol)`),'dragged pet did not resume its idle patrol');
    const leftSamples=[];
    for(let i=0;i<8;i++){await new Promise(r=>setTimeout(r,140));leftSamples.push(await E(`window.__zcodePrism.inspect().pets.actors.find(a=>a.id==='xiaohu')`));}
    assert(leftSamples.at(-1).x>leftSamples[0].x+3,'left-edge pet did not walk inward after release '+JSON.stringify({dragPoint,samples:leftSamples.map(a=>({x:a.x,direction:a.direction,pose:a.pose,patrol:a.patrol}))}));
    assert(leftSamples.every(a=>a.direction===1),'left-edge pet repeatedly reversed after release');
    await E(`${Q}.querySelector('.trigger').click()`);


    await click('小虎');await wait(()=>readConfig().mascot.lineup.length===3,'xiaohu not removed');
    await click('摸摸');await new Promise(r=>setTimeout(r,1500));
    const petShot=await s.send('Page.captureScreenshot',{format:'png'});fs.writeFileSync(path.resolve('zcode-prism-pets-preview.png'),Buffer.from(petShot.data,'base64'));
    // Review the native vector drawings at a larger size, without adding test UI to the product.
    const artSource='const ZCODE_PET_ATLASES='+JSON.stringify(readPetAssets())+';\n'+fs.readFileSync(new URL('../src/anime-pets.js',import.meta.url),'utf8');
    await E(`(async()=>{${artSource}\nfor(let i=0;i<100&&!animePets.artReady();i++)await new Promise(r=>setTimeout(r,20));\nconst root=document.createElement('div');root.id='character-review';root.style.cssText='position:fixed;inset:0;z-index:2147483647;background:radial-gradient(ellipse at 50% 0%,#293345,#10151d 65%);color:#edf3fa;padding:54px;display:flex;flex-direction:column;justify-content:center;align-items:center;font-family:Segoe UI,Microsoft YaHei,sans-serif';
      root.innerHTML='<div style="font-size:12px;letter-spacing:5px;color:#a8b5c9">ZCODE PRISM · ANIME COMPANIONS</div><h1 style="font-size:32px;font-weight:500;margin:12px 0 36px">熟悉的伙伴，新的线条</h1>';
      const grid=document.createElement('div');grid.style.cssText='display:flex;gap:24px';root.append(grid);
      for(const [kind,name,en,color]of [['xiaohu','小虎','XIAOHU','#f0a8c0'],['doraemon','哆啦A梦','DORAEMON','#67c9ee'],['pikachu','皮卡丘','PIKACHU','#f1d46a'],['totoro','龙猫','TOTORO','#afc4b1']]){
        const card=document.createElement('section');card.style.cssText='width:264px;border:1px solid #ffffff15;border-radius:24px;padding:28px 20px;background:#ffffff05;text-align:center';
        const title=document.createElement('div');title.style.cssText='font-size:11px;letter-spacing:3px;color:'+color;title.textContent=en;card.append(title);
        function pic(pose,w,h){const c=document.createElement('canvas');c.width=w*2;c.height=h*2;c.style.cssText='width:'+w+'px;height:'+h+'px';const x=c.getContext('2d');x.scale(2,2);const part=animePets.layers(kind,pose,0,{noShadow:true})[0];animePets.paint(x,part,0,0,w,h);return c;}
        const hero=pic('idle',200,213);hero.style.margin='14px 0 4px';card.append(hero);const label=document.createElement('h2');label.style.cssText='font-size:21px;font-weight:500;margin:12px 0 20px';label.textContent=name;card.append(label);
        const row=document.createElement('div');row.style.cssText='display:flex;justify-content:center;gap:16px;border-top:1px solid #ffffff10;padding-top:16px';for(const [pose,label]of [['happy','开心'],['sleep','打盹']]){const item=document.createElement('div');item.append(pic(pose,70,75));const t=document.createElement('div');t.style.cssText='font-size:11px;color:#93a1b7;margin-top:4px';t.textContent=label;item.append(t);row.append(item);}card.append(row);grid.append(card);
      }
      document.body.append(root);})()`);
    const review=await s.send('Page.captureScreenshot',{format:'png'});fs.writeFileSync(path.resolve('zcode-prism-anime-review.png'),Buffer.from(review.data,'base64'));
    await E(`(async()=>{${artSource}\nfor(let i=0;i<100&&!animePets.artReady();i++)await new Promise(r=>setTimeout(r,20));\nconst root=document.querySelector('#character-review');root.replaceChildren();
      const title=document.createElement('h1');title.textContent='小满 · 你的橘猫伙伴';title.style.cssText='font-size:32px;font-weight:500';root.append(title);
      const caption=document.createElement('p');caption.textContent='橘色虎斑 · M 字额纹 · 粉鼻子 · 环纹尾巴';caption.style.color='#e7bd84';root.append(caption);
      const grid=document.createElement('div');grid.style.cssText='display:flex;gap:32px;margin-top:32px';root.append(grid);
      for(const [pose,label]of [['idle','陪你工作'],['happy','摸摸小满'],['sleep','蜷起来睡一会']]){
        const box=document.createElement('section');box.style.cssText='width:280px;padding:24px;border-radius:28px;background:#ffffff07;border:1px solid #ffffff12;text-align:center';
        const c=document.createElement('canvas');c.width=480;c.height=520;c.style.cssText='width:240px;height:260px';const ctx=c.getContext('2d');const part=animePets.layers('xiaoman',pose,0,{noShadow:true})[0];animePets.paint(ctx,part,0,0,480,520);box.append(c);
        const name=document.createElement('p');name.textContent=label;box.append(name);grid.append(box);
      }
    })()`);
    const xiaomanShot=await s.send('Page.captureScreenshot',{format:'png'});fs.writeFileSync(path.resolve('zcode-prism-xiaoman-preview.png'),Buffer.from(xiaomanShot.data,'base64'));
    await E(`(async()=>{${artSource}\nfor(let i=0;i<100&&!animePets.artReady();i++)await new Promise(r=>setTimeout(r,20));\nconst root=document.querySelector('#character-review');root.replaceChildren();
      const title=document.createElement('h1');title.textContent='小虎 · 小满 · 小葵 · 小新 · 十九';title.style.cssText='font-size:32px;font-weight:500';root.append(title);
      const subtitle=document.createElement('p');subtitle.textContent='照片里的伙伴 · 本机待验收';subtitle.style.color='#adbdce';root.append(subtitle);
      const grid=document.createElement('div');grid.style.cssText='display:flex;gap:16px;margin-top:20px';root.append(grid);
      for(const [kind,label,detail]of [['xiaohu','小虎','灰棕虎斑 · 花边项圈'],['xiaoman','小满','橘色虎斑 · 粉鼻子'],['xiaokui','小葵','黑橘分脸 · 白胸白爪'],['xiaoxin','小新','蓝眼睛 · 长毛围脖'],['shijiu','十九','奶油金长毛 · 圆脸大眼']]){
        const card=document.createElement('section');card.style.cssText='width:220px;padding:16px;border-radius:24px;background:#ffffff07;border:1px solid #ffffff12;text-align:center';
        const title=document.createElement('h2');title.textContent=label;card.append(title);
        function pic(pose,w,h){const c=document.createElement('canvas');c.width=w*2;c.height=h*2;c.style.cssText='width:'+w+'px;height:'+h+'px';const ctx=c.getContext('2d'),part=animePets.layers(kind,pose,0,{noShadow:true})[0];animePets.paint(ctx,part,0,0,c.width,c.height);return c;}
        card.append(pic('idle',188,215));const note=document.createElement('p');note.textContent=detail;note.style.color='#bdc7d1';card.append(note);
        const row=document.createElement('div');row.append(pic('happy',86,96),pic('sleep',86,96));card.append(row);grid.append(card);
      }
    })()`);
    const familyShot=await s.send('Page.captureScreenshot',{format:'png'});fs.writeFileSync(path.resolve('zcode-prism-family-preview.png'),Buffer.from(familyShot.data,'base64'));


    await E(`document.getElementById('character-review').remove()`);
    await click('壁纸');await click('精选');await click('极光湾');
    await wait(()=>readConfig().wallpaper.scene==='aurora','scene switch failed');
    await new Promise(r=>setTimeout(r,400));
    const shot=await s.send('Page.captureScreenshot',{format:'png'});fs.writeFileSync(path.resolve('zcode-prism-preview.png'),Buffer.from(shot.data,'base64'));
    // Refresh recovery uses the daemon and persisted gallery rather than a mock bridge.
    await s.send('Page.reload');
    await wait(()=>E(`!!window.__zcodePrism?.inspect().ready && !!document.querySelector('#zcode-prism-wallpaper-layer img')`),'reload recovery failed');
    assert.equal(readConfig().wallpaper.library.length,2);assert(readConfig().wallpaper.favorites.includes('aurora'));
    assert.deepEqual([...readConfig().mascot.lineup].sort(),['doraemon','pikachu','totoro']);
    await E(`document.getElementById('zcode-prism-dock-host').shadowRoot.querySelector('.trigger').click()`);
    await click('壁纸');await click('本地');await click('移除 test-wallpaper.png');
    async function press(selector){
      // Wait for the drawer's opening transition before using physical coordinates.
      await new Promise(r=>setTimeout(r,320));
      const p=await E(`(()=>{const b=${Q}.querySelector(${JSON.stringify(selector)}),r=b.getBoundingClientRect();return {x:r.x+r.width/2,y:r.y+r.height/2}})()`);
      await s.send('Input.dispatchMouseEvent',{type:'mouseMoved',...p});
      await s.send('Input.dispatchMouseEvent',{type:'mousePressed',...p,button:'left',clickCount:1});
      await s.send('Input.dispatchMouseEvent',{type:'mouseReleased',...p,button:'left',clickCount:1});
    }
    async function confirm(label){await press(`.question button[aria-label="${label}"]`);}
    await confirm('移除');await wait(()=>readConfig().wallpaper.library.length===1,'gallery removal did not persist');
    assert.equal(readConfig().wallpaper.library[0].name,'test-loop.webm');
    await click('系统');await click('重置界面设置');await confirm('重置');
    await wait(()=>readConfig().wallpaper.enabled===false,'reset did not apply');
    assert.equal(readConfig().wallpaper.library.length,1);assert(readConfig().wallpaper.favorites.includes('aurora'));
    // A signed UI package through the real daemon: manual check, confirmation, every window switches, restart keeps it, one offline rollback.
    await click('系统');
    const phase=()=>E(`${Q}.querySelector('.update-card')?.dataset.phase`),status=()=>E(`${Q}.querySelector('.update-card [role=status]')?.textContent`);
    assert.equal(await phase(),'idle');
    await press('.update-actions button[aria-label="检查更新"]');
    await wait(async()=>await phase()==='available','signed release was not offered: '+await status());
    await press(`.update-actions button[aria-label="更新到 v${next}"]`);
    await confirm(`更新到 v${next}`);
    await wait(async()=>await phase()==='installed','signed UI was not installed: '+await status());
    assert.match(await E(`${Q}.textContent`),/UI-HOT-UPDATE-MARK/);
    const cache=path.join(data,'ui-update.json');
    // The cache keeps the raw signed envelope for the active and previous generations.
    const cached=()=>{const saved=JSON.parse(fs.readFileSync(cache,'utf8'));return saved.active?JSON.parse(JSON.parse(saved.active).payload).version:null;};
    assert.equal(cached(),next);
    // A daemon restart reloads the verified cache instead of the packaged UI, and the rollback offer survives with it.
    fs.writeFileSync(path.join(data,'stop'),'1');await daemonJob;daemonJob=null;
    daemonJob=runDaemon(inspect,()=>0,{enginePlatform:'test',...updater});
    await wait(()=>E(`!!window.__zcodePrism?.inspect().ready && !!document.getElementById('zcode-prism-dock-host')`),'restart did not reattach');
    await E(`${Q}.querySelector('.trigger').click()`);await click('系统');
    assert.equal(await phase(),'idle');
    assert.match(await E(`${Q}.textContent`),/UI-HOT-UPDATE-MARK/);
    // The retained previous generation restores offline and clears the cache.
    await press(`.update-actions button[aria-label="回退到 v${BASE_VERSION}"]`);
    await confirm(`回退到 v${BASE_VERSION}`);
    await wait(async()=>await phase()==='rolledBack','rollback failed: '+await status());
    assert.doesNotMatch(await E(`${Q}.textContent`),/UI-HOT-UPDATE-MARK/);
    assert.equal(cached(),null);
    fs.writeFileSync(path.join(data,'stop'),'1');await daemonJob;daemonJob=null;
    assert.equal(await E(`!!document.querySelector('#zcode-prism-dock-host,#zcode-prism-styles,#zcode-prism-wallpaper-layer,#zcode-prism-mascot-host')`),false);
    assert.equal(await E(`document.querySelector('[data-composer-surface-variant]')===null`),true,'native anchors restored');
  }finally{
    if(daemonJob){fs.mkdirSync(data,{recursive:true});fs.writeFileSync(path.join(data,'stop'),'1');await daemonJob.catch(()=>{});}
    if(s){try{await s.send('Browser.close');}catch{}s.close();}else child.kill();
    await new Promise(r=>setTimeout(r,600));const resolved=path.resolve(temp);assert(resolved.startsWith(path.resolve(os.tmpdir())+path.sep)&&path.basename(resolved).startsWith('zcode-prism-test-'));
    try{fs.rmSync(resolved,{recursive:true,force:true,maxRetries:2,retryDelay:200});}catch{}
  }
});
