/* ZCode 4.2 usage adapter: a read-only subscription to the visible pane's projection.
 * Older builds fall back to the native gauge label; unknown data stays unknown. */
const menuTarget='[data-chat-toolbar-popover-trigger],[role="menu"],[data-zp-usage]';
let zcodeUsageController;
function mountComposerControls(){
  let box,bar,fields={},details,current=null,offStore,timer,updateTimer,destroyed=false,generation=0,observedPane;
  let projected=zpUsageValues(null),round=null,debugCache=null,point=null,estimated=null,estimatedAt=0,activeSince=0;
  let lastActive=false,lastQuery=0,nextQuery=0,querying=false,lastUsageKey='',source='unavailable';
  const hiddenMeters=new Set(),numeric=n=>typeof n==='number'&&Number.isFinite(n),count=n=>zpCount(n);
  const usageSlots=new Set();
  const enabled=()=>config.enabled&&Object.hasOwn(win,'__zcodePrismStateRevision')&&(config.contextCapsule||config.cacheHitRate||config.outputTps);
  const format=n=>numeric(n)?n.toLocaleString('en-US',{maximumFractionDigits:1}):'—';
  const percentage=n=>numeric(n)?format(n)+'%':'—';
  function bindingFor(owner){
    const meter=owner?.querySelector('[data-testid="chat-context-usage-trigger"]');
    const node=meter||owner?.querySelector('[data-testid="v4-composer-input"],[data-lexical-editor]')||owner;
    if(!node)return {meter:null};
    const slot=Object.keys(node).find(k=>k.startsWith('__reactFiber$'));
    let fiber=slot&&node[slot],store,usage,sessionId=owner.closest('[data-session-pane-root]')?.getAttribute('data-session-id')||'',workspacePath,workspaceIdentity,agent;
    for(let i=0;fiber&&i<180;i++,fiber=fiber.return){
      const p=fiber.memoizedProps;if(!p||typeof p!=='object')continue;
      if(!store&&typeof p.projectionStore?.getState==='function'&&typeof p.projectionStore?.subscribe==='function')store=p.projectionStore;
      if(!usage&&p.usage?.contextWindow)usage=p.usage;
      if(typeof p.workspacePath==='string'&&typeof p.sessionId==='string'&&(!sessionId||sessionId===p.sessionId)){
        sessionId ||= p.sessionId;workspacePath ??= p.workspacePath;workspaceIdentity ??= p.workspaceIdentity;
      }
      if(!agent)for(const value of [p.services,p.value,p])if(typeof value?.zcodeAgentService?.readSessionDebug==='function'){agent=value.zcodeAgentService;break;}
    }
    const state=store?.getState(),snapshot=state?.snapshot;
    sessionId ||= typeof snapshot?.sessionId==='string'?snapshot.sessionId:'';
    return {meter,store,usage,key:sessionId,workspacePath,workspaceIdentity,agent};
  }
  function nativeContext(meter){
    const label=meter?.getAttribute('aria-label')||'';
    const match=/(?:已用|used)\s*([\d,]+)\s*\/\s*(?:总量|总计|total)\s*([\d,]+)/i.exec(label);
    if(!match)return null;
    const used=Number(match[1].replaceAll(',','')),capacity=Number(match[2].replaceAll(',',''));
    return zpUsageValues({contextWindow:{usedTokens:used,maxTokens:capacity}});
  }
  function ring(){
    for(const node of hiddenMeters)if(node!==current?.meter||!config.enabled||!config.hideNativeRing){node.removeAttribute('data-zcode-prism-native-ring-hidden');hiddenMeters.delete(node);}
    if(current?.meter&&config.enabled&&config.hideNativeRing){current.meter.setAttribute('data-zcode-prism-native-ring-hidden','');hiddenMeters.add(current.meter);}
  }
  function unbind(){
    generation++;offStore?.();offStore=null;current=null;projected=zpUsageValues(null);round=debugCache=point=estimated=null;
    estimatedAt=activeSince=lastQuery=nextQuery=0;lastActive=false;querying=false;lastUsageKey='';source='unavailable';
  }
  function subscribe(next){
    unbind();current=next;
    if(next.store){
      const off=next.store.subscribe(()=>{if(!destroyed&&!doc.hidden&&!updateTimer)updateTimer=setTimeout(()=>{updateTimer=0;update();},80);});
      if(typeof off==='function')offStore=off;
    }
  }
  function takeSnapshot(){
    if(!current)return {values:zpUsageValues(null),active:false,valid:false};
    const visibleKey=box?.closest('[data-session-pane-root]')?.getAttribute('data-session-id');
    if(visibleKey&&current.key&&visibleKey!==current.key)return {values:zpUsageValues(null),active:false,valid:false};
    const snapshot=current.store?.getState()?.snapshot;
    if(snapshot&&current.key&&snapshot.sessionId&&snapshot.sessionId!==current.key)return {values:zpUsageValues(null),active:false,valid:false};
    const raw=snapshot?.usage||current.usage;
    let values=zpUsageValues(raw);source=raw?'projection':'unavailable';
    if(values.percent===null){const native=nativeContext(current.meter);if(native){values={...values,used:native.used,capacity:native.capacity,percent:native.percent};if(!raw)source='native-gauge';}}
    const phase=snapshot?.control?.phase;
    const active=snapshot?.control?.canStop===true||['running','streaming','processing','busy'].includes(phase);
    return {values,active,valid:true};
  }
  async function queryDebug(force=false){
    if(destroyed||!enabled()||doc.hidden||querying||!current?.key||!current.agent||!current.workspacePath)return;
    if(!config.outputTps&&(!config.cacheHitRate||projected.session.rate!==null))return;
    const now=Date.now();if(now<nextQuery&&!force||now-lastQuery<1500)return;
    const binding=current,token=generation;lastQuery=now;nextQuery=now+(lastActive?5000:30000);querying=true;
    try{
      // This is the same local read used by ZCode's developer usage panel.
      // Only numeric rounds/cache fields are projected; networkEntries are never inspected.
      const result=await binding.agent.readSessionDebug({workspacePath:binding.workspacePath,...(binding.workspaceIdentity?{workspaceIdentity:binding.workspaceIdentity}:{}),sessionId:binding.key});
      if(destroyed||token!==generation||current!==binding)return;
      const visibleKey=box?.closest('[data-session-pane-root]')?.getAttribute('data-session-id');
      if(visibleKey&&visibleKey!==binding.key)return;
      round=zpLatestRound(result?.rounds);const c=result?.cache;
      debugCache=c?zpCache(c.totalInputTokens,c.totalCacheReadTokens,c.hitRate):null;
      render();
    }catch{/* Unsupported providers and absent diagnostics remain —. */}
    finally{if(token===generation)querying=false;}
  }
  function makeBar(){
    if(bar?.isConnected)return;
    bar=doc.createElement('div');bar.className='cp-usage';bar.setAttribute('data-zp-usage','');bar.setAttribute('role','group');bar.setAttribute('aria-label',text('对话用量','Conversation usage'));
    for(const [key,label]of [['cache',text('缓存','Cache')],['tps','TPS'],['context',text('上下文','Context')]]){
      const part=doc.createElement('span'),caption=doc.createElement('span'),value=doc.createElement('b');caption.textContent=label;value.textContent='—';part.dataset.zpMetric=key;
      part.className=key==='context'?'cp-usage-context':key==='cache'?'cp-usage-cache':'cp-usage-speed';
      if(key==='tps')part.append(value,caption);else part.append(caption,value);bar.append(part);fields[key]={part,value};
    }
    const cache=fields.cache.part;cache.tabIndex=0;cache.setAttribute('role','button');cache.setAttribute('aria-expanded','false');
    details=doc.createElement('div');details.className='zp-usage-details';details.hidden=true;details.setAttribute('role','tooltip');bar.append(details);
    const show=()=>{if(config.cacheHitRate){details.hidden=false;cache.setAttribute('aria-expanded','true');}};
    const hide=()=>{details.hidden=true;cache.setAttribute('aria-expanded','false');};
    cache.addEventListener('pointerenter',show);cache.addEventListener('focus',show);bar.addEventListener('pointerleave',hide);
    cache.addEventListener('click',()=>details.hidden?show():hide());
    cache.addEventListener('keydown',e=>{if(e.key==='Escape'){e.preventDefault();hide();}else if(e.key==='Enter'||e.key===' '){e.preventDefault();details.hidden?show():hide();}});
    bar.addEventListener('focusout',e=>{if(!bar.contains(e.relatedTarget))hide();});
    bar.dataset.zpCompactLabel=text('用量','Usage');
  }
  function placeBar(){
    const model=box?.querySelector('[data-testid="chat-model-select-trigger"]'),slot=model?.parentElement;
    for(const node of usageSlots)if(node!==slot){node.removeAttribute('data-zp-usage-slot');usageSlots.delete(node);}
    if(!slot){bar.hidden=true;return;}
    slot.setAttribute('data-zp-usage-slot','');usageSlots.add(slot);
    if(bar.parentElement!==slot||bar.nextElementSibling!==model)slot.insertBefore(bar,model);
    bar.hidden=false;
    bar.dataset.zpSize=box.clientWidth<420?'tiny':box.clientWidth<540?'compact':'full';
    bar.tabIndex=bar.dataset.zpSize==='tiny'?0:-1;
  }
  function selectedSpeed(){
    if(lastActive){
      if(numeric(estimated)&&Date.now()-estimatedAt<5000)return {value:estimated,estimated:true};
      if(numeric(round?.tps)&&numeric(round.at)&&round.at>=activeSince-1000)return {value:round.tps,estimated:false};
      return {value:null,estimated:false};
    }
    return {value:round?.tps??null,estimated:false};
  }
  function render(){
    ring();if(!box||!enabled()){bar?.remove();bar=null;for(const node of usageSlots)node.removeAttribute('data-zp-usage-slot');usageSlots.clear();return;}
    makeBar();
    placeBar();
    fields.context.part.hidden=!config.contextCapsule;fields.cache.part.hidden=!config.cacheHitRate;fields.tps.part.hidden=!config.outputTps;
    const session=projected.session.rate!==null?projected.session:debugCache||projected.session;
    const request=projected.request.rate!==null?projected.request:round?zpCache(round.input,round.cached):projected.request;
    const cached=config.cacheScope==='request'?request:session,speed=selectedSpeed();
    fields.context.value.textContent=percentage(projected.percent);
    fields.context.part.title=projected.used!==null&&projected.capacity>0?`${format(projected.used)} / ${format(projected.capacity)} tokens`:text('当前会话尚无上下文数据','No context data for this session');
    fields.context.part.dataset.cpBand=projected.percent>=92?'high':projected.percent>=80?'near':'normal';
    fields.cache.value.textContent=percentage(cached.rate);
    fields.cache.part.title=text('缓存读取 / 总输入；悬停查看本次与累计','Cache read / input. Hover for both scopes');
    fields.tps.value.textContent=(speed.estimated?'≈':'')+format(speed.value);
    const summary=`${text('缓存','Cache')} ${percentage(cached.rate)} · ${format(speed.value)} TPS · ${text('上下文','Context')} ${percentage(projected.percent)}`;
    bar.title=summary;bar.setAttribute('aria-label',summary);
    fields.tps.part.title=speed.estimated?text('累计输出 token 的增量估算，包含等待时间','Estimated from output token deltas, including waits'):
      numeric(speed.value)?text('最近一次有记录的模型请求的原生生成速度（tokens/s）','Native generation speed from the latest recorded model request (tokens/s)'):
      text('此会话暂无可靠速度记录；下一次请求提供记录后更新','No reliable speed record yet. Updates when the provider reports one.');
    details.replaceChildren();
    const title=doc.createElement('strong');title.textContent=text('缓存命中率 · 已缓存 / 总输入','Cache hits · cached / input');details.append(title);
    for(const [key,label,data]of [['session',text('会话累计','Session'),session],['request',text('本次请求','Latest request'),request]]){
      const line=doc.createElement('div'),name=doc.createElement('span'),value=doc.createElement('b'),tokens=doc.createElement('small');name.textContent=label;value.textContent=percentage(data.rate);
      tokens.textContent=`${format(data.cached)} / ${format(data.input)} tokens`;line.className='zp-cache-line';line.dataset.selected=String(config.cacheScope===key);line.append(name,value,tokens);details.append(line);
    }
  }
  function update(){
    if(destroyed||!enabled()||doc.hidden)return;
    const sample=takeSnapshot();projected=sample.values;
    if(!sample.valid){source='unavailable';round=debugCache=point=estimated=null;render();return;}
    if(sample.active&&!lastActive){activeSince=Date.now();round=null;estimated=null;point=null;}
    if(!sample.active){point=null;estimated=null;}
    lastActive=sample.active;
    const speed=zpSpeedSample(point,current?.key,projected.output,Date.now(),lastActive);point=speed.point;
    if(numeric(speed.rate)){estimated=speed.rate;estimatedAt=Date.now();}
    const key=[projected.request.input,projected.request.cached,projected.session.input].join('/'),changed=key!==lastUsageKey;lastUsageKey=key;
    render();void queryDebug(changed);
  }
  function scan(){
    if(destroyed||!box?.isConnected){bar?.remove();bar=null;if(current)unbind();ring();return;}
    if(!enabled()){if(current)unbind();current={meter:box.querySelector('[data-testid="chat-context-usage-trigger"]')};render();return;}
    if(doc.hidden)return;
    const pane=box.closest('[data-session-pane-root]');
    if(pane!==observedPane){paneObserver.disconnect();observedPane=pane;if(pane)paneObserver.observe(pane,{attributes:true,attributeFilter:['data-session-id','data-session-generation']});}
    const next=bindingFor(box);
    if(!current||next.key!==current.key||next.store!==current.store)subscribe(next);
    else Object.assign(current,next);
    update();
  }
  function apply(next){if(destroyed)return;if(!timer)timer=setInterval(scan,1000);if(box!==next){bar?.remove();bar=null;unbind();box=next;}scan();}
  function schedule(){if(!updateTimer&&!destroyed)updateTimer=setTimeout(()=>{updateTimer=0;scan();},80);}
  const paneObserver=new MutationObserver(()=>{
    const key=observedPane?.getAttribute('data-session-id');
    if(current?.key&&key&&key!==current.key){projected=zpUsageValues(null);round=debugCache=point=estimated=null;source='unavailable';render();}
    schedule();
  });
  listen(doc,'visibilitychange',()=>{if(!doc.hidden)scan();});listen(win,'focus',scan);
  timer=setInterval(scan,1000);
  const controller={apply,turnChanged:schedule,checkView:schedule,scrollHold(){},
    inspect(){const speed=selectedSpeed();return {source,context:projected.percent,sessionCache:projected.session.rate??debugCache?.rate??null,requestCache:projected.request.rate??(round?zpCache(round.input,round.cached).rate:null),tps:speed.value,estimated:speed.estimated};},
    destroy(){destroyed=disposed;clearInterval(timer);timer=null;clearTimeout(updateTimer);updateTimer=0;paneObserver.disconnect();observedPane=null;unbind();box=null;bar?.remove();bar=null;for(const node of usageSlots)node.removeAttribute('data-zp-usage-slot');usageSlots.clear();for(const node of hiddenMeters)node.removeAttribute('data-zcode-prism-native-ring-hidden');hiddenMeters.clear();}
  };
  zcodeUsageController=controller;return controller;
}
