export const bindingName = '__zcodePrismHostCall';
export function eligible(t) {
  if (t?.type !== 'page' || !t.webSocketDebuggerUrl) return false;
  try {
    const u = new URL(t.url);
    return u.protocol === 'file:' && /\/out\/renderer\/index\.html$/i.test(decodeURIComponent(u.pathname)) &&
      !u.searchParams.has('pluginId');
  } catch { return false; }
}
export async function targets(port) {
  const r = await fetch(`http://127.0.0.1:${port}/json/list`, { redirect: 'error', signal: AbortSignal.timeout(2000) });
  if (!r.ok) throw new Error(`CDP HTTP ${r.status}`);
  const list = await r.json();
  if (!Array.isArray(list)) throw new Error('无效 CDP 返回');
  return list.filter(eligible);
}
export class Session {
  constructor(url, port) {
    const u = new URL(url);
    if (u.protocol !== 'ws:' || u.hostname !== '127.0.0.1' || +u.port !== port ||
      u.username || u.password || !/^\/devtools\/page\/[\w-]+$/.test(u.pathname)) throw new Error('无效调试地址');
    this.url = url; this.seq = 0; this.pending = new Map(); this.closed = false;
  }
  async connect() {
    const ws = this.ws = new WebSocket(this.url);
    await new Promise((resolve,reject) => {
      const timer = setTimeout(() => { ws.close(); reject(new Error('CDP 连接超时')); },4000);
      ws.addEventListener('open',()=>{clearTimeout(timer);resolve();},{once:true});
      ws.addEventListener('error',()=>{clearTimeout(timer);reject(new Error('CDP 连接失败'));},{once:true});
    });
    ws.addEventListener('message', ev => {
      let m; try { m=JSON.parse(ev.data); } catch { return; }
      if (m.id) { const p=this.pending.get(m.id); if(p){clearTimeout(p.timer);this.pending.delete(m.id);m.error?p.reject(new Error(m.error.message)):p.resolve(m.result);} }
      else if(m.method==='Runtime.bindingCalled' && m.params.name===bindingName) this.onBinding?.(m.params.payload);
    });
    ws.addEventListener('close',()=>{this.closed=true;for(const p of this.pending.values()){clearTimeout(p.timer);p.reject(new Error('CDP 已断开'));}this.pending.clear();});
  }
  send(method, params = {}) {
    return new Promise((resolve,reject)=>{
      if(this.closed || this.ws.readyState!==WebSocket.OPEN) return reject(new Error('CDP 未连接'));
      const id=++this.seq, timer=setTimeout(()=>{this.pending.delete(id);reject(new Error(`${method} 超时`));},10000);
      this.pending.set(id,{resolve,reject,timer}); this.ws.send(JSON.stringify({id,method,params}));
    });
  }
  async evaluate(expression, options={}) {
    expression=expression.replaceAll('codexPrism','zcodePrism').replaceAll('codex-prism','zcode-prism');
    const r=await this.send('Runtime.evaluate',{expression,returnByValue:true,awaitPromise:true,...(options.contextId?{contextId:options.contextId}:{})});
    if(r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description || r.exceptionDetails.text);
    return r.result?.value;
  }
  async wallpaperURL(item) {
    const {checkedMovie}=await import('../prism/src/daemon/wallpaper-engine/library.mjs');
    const {frameTree:{frame}}=await this.send('Page.getFrameTree');
    if(!eligible({type:'page',url:frame.url,webSocketDebuggerUrl:this.url}))throw new Error('不是 ZCode 主窗口');
    const {executionContextId:contextId}=await this.send('Page.createIsolatedWorld',{frameId:frame.id,worldName:'ZcodePrismWallpaper'});
    const {result}=await this.send('Runtime.evaluate',{contextId,expression:'Object.assign(document.createElement("input"),{type:"file"})',silent:true});
    const objectId=result?.objectId;if(!objectId)throw new Error('无法创建媒体输入控件');
    try{
      const {file,size,mime}=await checkedMovie(item);
      await this.send('DOM.setFileInputFiles',{objectId,files:[file]});
      const reply=await this.send('Runtime.callFunctionOn',{objectId,arguments:[{value:size},{value:mime}],returnByValue:true,silent:true,
        functionDeclaration:'function(size,type){const f=this.files[0];if(!this.isConnected&&f&&f.size===size)return URL.createObjectURL(f.slice(0,size,type))}'});
      const url=reply.result?.value;if(typeof url!=='string'||!url.startsWith('blob:'))throw new Error('无法读取媒体');return url;
    }finally{await this.send('Runtime.releaseObject',{objectId}).catch(()=>{});}
  }
  close(){this.ws?.close();}
}
