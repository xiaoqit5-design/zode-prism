import fs from 'node:fs';
import {UI_PARTS as VENDOR_PARTS} from '../prism/src/runtime/bundle-compiler.mjs';
import {runtimeBundle,ZCODE_PARTS} from './bundle.mjs';
export const UI_PARTS=Object.freeze([...VENDOR_PARTS,...ZCODE_PARTS.map(n=>'zcode/'+n)]);
export const BASE_VERSION=JSON.parse(fs.readFileSync(new URL('../package.json',import.meta.url),'utf8')).version;
export function compileRuntimeBundle(config,update){return {script:runtimeBundle(update)};}
