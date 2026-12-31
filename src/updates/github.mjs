/* Codex Prism · GPL-3.0-only · Only reached by a manual Dock action. */
import {ASSET,PROJECT,LIMIT,digest,validVersion} from './release.mjs';
import {setTimeout as wait} from 'node:timers/promises';

const api='https://api.github.com/repos/'+PROJECT+'/releases/';
// Unauthenticated API calls share 60 requests per hour per IP, which one NAT'd office exhausts quickly.
// The public release pages answer the same question outside that budget. The pinned signature, not the
// transport, is what authenticates a package, so the pages are only a fallback and never a shortcut.
const web='https://github.com/'+PROJECT+'/releases/';
const tagPage=new RegExp('^https://github\\.com/'+PROJECT.replaceAll('.','\\.')+'/releases/tag/(v\\d+\\.\\d+\\.\\d+)$');
const storage=new Set(['release-assets.githubusercontent.com','objects.githubusercontent.com']);
const headers={'User-Agent':'Zcode-Prism-Updater','X-GitHub-Api-Version':'2022-11-28'};

// One redirect, and only to GitHub's release storage. Never to a host named by a page or a renderer.
async function follow(response,get,init) {
  if(![301,302,303,307,308].includes(response.status)) return response;
  await response.body?.cancel();
  const dest=new URL(response.headers.get('location'));
  if(dest.protocol!=='https:'||dest.port||dest.username||dest.password||!storage.has(dest.hostname)) throw Error('redirect');
  return get(dest.href,{...init,headers:{Accept:'application/octet-stream'}});
}
async function read(url,binary,limit,request) {
  const signal=AbortSignal.timeout(binary?20000:10000);
  const init={redirect:'manual',credentials:'omit',referrerPolicy:'no-referrer',signal,
    headers:{...headers,Accept:binary?'application/octet-stream':'application/vnd.github+json'}};
  // One retry per user action, sharing the original deadline across both
  // hosts. Never retry rate limits, verification failures or redirects.
  let retried=false;
  async function get(address,options) {
    const result=await request(address,options);
    if (retried || ![502,503,504].includes(result.status) || result.headers.has('retry-after')) return result;
    retried=true;
    await result.body?.cancel();
    await wait(300,undefined,{signal});
    return request(address,options);
  }
  let response=await get(url,init);
  if(binary)response=await follow(response,get,init);
  if(!response.ok || !response.body || Number(response.headers.get('content-length'))>limit){
    await response.body?.cancel();
    if(!binary && response.status===404) throw Error('unpublished');
    if(response.status===429 || (response.status===403 &&
      (response.headers.get('x-ratelimit-remaining')==='0'||response.headers.has('retry-after')))) throw Error('rate');
    if(response.status===403)throw Error('denied');
    throw Error('download');
  }
  let size=0;
  const chunks=[];
  for await(const bytes of response.body){
    size+=bytes.byteLength;
    if(size>limit) throw Error('limit');
    chunks.push(bytes);
  }
  return Buffer.concat(chunks);
}

async function releaseAsset(request) {
  const raw=await read(api+'latest',false,512*1024,request);
  const release=JSON.parse(raw.toString('utf8'));
  const version=typeof release.tag_name==='string'?release.tag_name.replace(/^v/,''):'';
  if(!validVersion(version)||release.draft!==false||release.prerelease!==false) throw Error('incompatible');
  const asset=Array.isArray(release.assets)&&release.assets.find(x=>x?.name===ASSET && x.state==='uploaded');
  if(!asset || !Number.isSafeInteger(asset.id)||asset.id<1 || !Number.isSafeInteger(asset.size)||
      asset.size<1 || asset.size>LIMIT || (asset.digest!=null && !/^sha256:[a-f0-9]{64}$/.test(asset.digest))) {
    return {version,manual:true};
  }
  // Never follow URLs supplied by a renderer or by release text.
  return {version,id:asset.id,size:asset.size,digest:asset.digest};
}
async function pageAsset(request) {
  // "latest" on the release pages points at the newest stable tag, or at the release list when there is none.
  const init={redirect:'manual',credentials:'omit',referrerPolicy:'no-referrer',signal:AbortSignal.timeout(10000),headers:{...headers,Accept:'text/html'}};
  const page=await request(web+'latest',init);
  await page.body?.cancel();
  const tag=tagPage.exec(page.headers.get('location')||'');
  if(!tag)throw Error([429,403].includes(page.status)?'rate':page.status>=500?'download':'unpublished');
  const version=tag[1].slice(1);
  // The size comes from the same single allowed redirect the download will take.
  const head=await follow(await request(web+'download/v'+version+'/'+ASSET,{...init,method:'HEAD'}),request,{...init,method:'HEAD'});
  await head.body?.cancel();
  const size=Number(head.headers.get('content-length'));
  if([429,403].includes(head.status))throw Error('rate');
  // A stable release without the signed asset needs a full installation, exactly like the API reports.
  return head.ok&&Number.isSafeInteger(size)&&size>0&&size<=LIMIT?{version,web:true,size}:{version,manual:true};
}
export async function latest(request=fetch){
  try { return await releaseAsset(request); }
  catch(err){ if(err.message!=='rate')throw err; return pageAsset(request); }
}
export async function download(asset,request=fetch){
  const page='https://github.com/'+PROJECT+'/releases/download/v'+asset.version+'/'+ASSET;
  let bytes;
  try { bytes=await read(asset.id?api+'assets/'+asset.id:page,true,asset.size||LIMIT,request); }
  catch(err){
    // The asset API shares the hourly budget of the lookup. The public link does not.
    if(err.message!=='rate'||!asset.id)throw err;
    bytes=await read(page,true,asset.size,request);
  }
  if((asset.size&&bytes.length!==asset.size) || (asset.digest&&asset.digest!==digest(bytes))) throw Error('integrity');
  return new TextDecoder('utf-8',{fatal:true}).decode(bytes);
}
