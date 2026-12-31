#!/usr/bin/env node
import * as host from '../src/host.mjs';
import fs from 'node:fs';
import path from 'node:path';
import { dataDir } from '../src/config.mjs';
const commands={launch:host.launch,'launch-ui':host.launchUI,daemon:host.daemon,status:host.status,
  install:host.install,stop:host.stop,'reset-ui':host.resetUi,uninstall:host.uninstall};
const cmd=process.argv[2]||'status';
try {
  if(!commands[cmd])throw new Error('命令：install | launch | status | stop | reset-ui | uninstall');
  const result=await commands[cmd]();if(result)console.log(JSON.stringify(result,null,2));
  if(result?.ok===false)process.exitCode=2;
} catch(e){
  console.error(e.stack||e.message);
  if(cmd==='daemon'){
    fs.mkdirSync(dataDir,{recursive:true});
    fs.appendFileSync(path.join(dataDir,'daemon.log'),`[${new Date().toISOString()}] ${e.stack||e.message}\n`);
  }
  process.exitCode=1;
}
