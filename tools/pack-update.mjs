/* Create one signed release asset locally. No Git operations. GPL-3.0-only */
import fs from 'node:fs';
import {UI_PARTS,BASE_VERSION,compileRuntimeBundle} from '../src/update-compiler.mjs';
import {ASSET,compare,digest,payloadFor,verifyPackage} from '../src/updates/release.mjs';
import {runPrivacyAndLicenseGate} from './privacy-gate.mjs';
export function pack(version=BASE_VERSION,sign){
 if(compare(version,BASE_VERSION)<0)throw Error('Version below base');
 const gate=runPrivacyAndLicenseGate();
 if(!gate.ok)throw Error(gate.errors.join('\n'));
 const files=Object.fromEntries(UI_PARTS.map(n=>[n,fs.readFileSync(new URL(n.startsWith('zcode/')?'../src/'+n.slice(6):'../prism/src/runtime/'+n,import.meta.url),'utf8')]));
 const payload=payloadFor(version,files),raw=JSON.stringify({payload,signature:sign(Buffer.from(payload))});
 const ui=verifyPackage(raw,version);compileRuntimeBundle(undefined,ui);
 const dest=new URL('../dist/v'+version+'/',import.meta.url);fs.mkdirSync(dest,{recursive:true});fs.writeFileSync(new URL(ASSET,dest),raw,{flag:'wx'});
 console.log('Verified',version,ASSET,digest(raw));
}
