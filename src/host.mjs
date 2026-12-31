import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { execFile, spawn } from 'node:child_process';
import { promisify } from 'node:util';
import { dataDir, readConfig, saveConfig } from './config.mjs';
import { runtimeBundle } from './bundle.mjs';
import { runDaemon } from './daemon.mjs';
import { resetUi as clearUiUpdate } from './updates/service.mjs';
export { runtimeBundle } from './bundle.mjs';
import { targets } from './cdp.mjs';

const exec = promisify(execFile);
export const root = fileURLToPath(new URL('../',import.meta.url));
const cli = path.join(root,'bin/zcode-prism.mjs');
const version = '0.4.4';
export function executable() {
  const candidates=[process.env.ZCODE_PRISM_EXE,path.join(process.env.LOCALAPPDATA||'','Programs/ZCode/ZCode.exe'),
    'C:/Program Files/ZCode/ZCode.exe'];
  const exe=candidates.find(p=>p && fs.existsSync(p));
  if(!exe)throw new Error('未找到 ZCode.exe，可用 ZCODE_PRISM_EXE 指定绝对路径');
  return path.resolve(exe);
}
export async function inspect() {
  if(process.platform!=='win32')throw new Error('此版本仅支持 Windows');
  const exe=executable();
  const {stdout}=await exec('powershell.exe',['-NoProfile','-NonInteractive','-ExecutionPolicy','Bypass','-File',path.join(root,'src/windows.ps1'),'-Executable',exe],{windowsHide:true,timeout:15000});
  const state=JSON.parse(stdout.replace(/^\uFEFF/,''));
  for(const port of state.ports||[]) {
    try { const pages=await targets(port); if(pages.length) return {...state,exe,port,pages}; } catch {}
  }
  return {...state,exe,port:0,pages:[]};
}
function alive(pid) { try { process.kill(pid,0);return true; } catch { return false; } }
export function daemonPid() {
  try { const p=+fs.readFileSync(path.join(dataDir,'daemon.pid'),'utf8');return Number.isInteger(p)&&p>0&&alive(p)?p:0; } catch {return 0;}
}
function log(message) { fs.appendFileSync(path.join(dataDir,'daemon.log'),`[${new Date().toISOString()}] ${message}\n`); }
export async function ensureDaemon() {
  if(daemonPid()) return;
  fs.mkdirSync(dataDir,{recursive:true});
  const child=spawn(process.execPath,[cli,'daemon'],{detached:true,stdio:'ignore',windowsHide:true});child.unref();
  for(let i=0;i<30;i++){
    await new Promise(r=>setTimeout(r,100));
    if(daemonPid()){
      // Give early configuration failures a chance to surface before reporting success.
      await new Promise(r=>setTimeout(r,300));if(daemonPid())return;
    }
  }
  throw new Error('后台启动失败，请检查 ~/.zcode-prism/daemon.log');
}
export async function launch() {
  const state=await inspect();
  await ensureDaemon();
  if(state.port) {
    // Let ZCode's single-instance handler restore/focus its own window.
    const focus=spawn(state.exe,[],{detached:true,stdio:'ignore',windowsHide:true});focus.unref();
    return {ok:true,status:'connected',message:'已连接并唤起 ZCode，按 Alt+Shift+P 打开设置面板'};
  }
  if(state.running)return {ok:false,status:'restart-required',message:'ZCode 正在普通模式运行。请保存工作，从托盘完全退出，再打开 ZCode (Prism)。后台会等待连接。'};
  const child=spawn(state.exe,['--remote-debugging-address=127.0.0.1','--remote-debugging-port=0'],{detached:true,stdio:'ignore',windowsHide:true});child.unref();
  for(let i=0;i<10;i++){
    await new Promise(r=>setTimeout(r,1500));
    const s=await inspect();if(s.port)return {ok:true,status:'started',message:'ZCode 已启动，按 Alt+Shift+P 打开设置面板'};
  }
  return {ok:false,status:'waiting',message:'已请求启动，尚未发现调试窗口；运行 status 查看详情'};
}
export async function daemon() { return runDaemon(inspect,daemonPid); }
export async function stop() {
  if(!daemonPid())return {ok:true,status:'stopped'};
  fs.writeFileSync(path.join(dataDir,'stop'),'1');
  for(let i=0;i<120;i++){await new Promise(r=>setTimeout(r,250));if(!daemonPid())return {ok:true,status:'stopped'};}
  throw new Error('后台尚未退出，请检查日志；没有强制结束应用');
}
export async function resetUi() {
  // Offline escape hatch for a signed UI that fails on this host. The old cache is kept as a .bak for diagnosis.
  const wasRunning=!!daemonPid();
  await stop();
  const reset=clearUiUpdate();
  if(wasRunning)await ensureDaemon();
  return {ok:true,reset,restartRequested:wasRunning,message:reset?'已移除热更新界面缓存，后台将使用安装包内的界面。原缓存保留为 .bak 备份。':'没有可重置的热更新界面缓存。'};
}
export async function status() {
  const state=await inspect();let runtime=null;
  try{runtime=JSON.parse(fs.readFileSync(path.join(dataDir,'state.json'),'utf8'));}catch{}
  return {version,dataDir,exe:state.exe,zcodeRunning:state.running,cdpPort:state.port,daemonPid:daemonPid(),runtime};
}
const psString=s=>`'${s.replaceAll("'","''")}'`;
export async function install() {
  if(process.platform!=='win32')throw new Error('仅支持 Windows');
  saveConfig(readConfig());
  const script=path.join(dataDir,'LaunchZcodePrism.vbs');
  const quote=s=>'"'+s.replaceAll('"','""')+'"';
  const command=`"${process.execPath}" "${cli}" launch-ui`;
  fs.writeFileSync(script,`Set sh = CreateObject("WScript.Shell")\r\nsh.Run ${quote(command)}, 0, False\r\n`);
  const shortcut=path.join(process.env.APPDATA,'Microsoft/Windows/Start Menu/Programs/ZCode (Prism).lnk');
  const ps=`$s=(New-Object -ComObject WScript.Shell).CreateShortcut(${psString(shortcut)});$s.TargetPath=$env:WINDIR+'\\System32\\wscript.exe';$s.Arguments=${psString('"'+script+'"')};$s.WorkingDirectory=${psString(root)};$s.IconLocation=${psString(executable()+',0')};$s.Save()`;
  await exec('powershell.exe',['-NoProfile','-NonInteractive','-EncodedCommand',Buffer.from(ps,'utf16le').toString('base64')],{windowsHide:true});
  return {ok:true,shortcut,message:'已创建 ZCode (Prism) 开始菜单入口；配置保存在 '+dataDir};
}
export async function launchUI() {
  let result;
  try { result=await launch(); } catch(e) { result={ok:false,status:'error',message:e.message}; }
  if(!result.ok){
    const ps=`(New-Object -ComObject WScript.Shell).Popup(${psString(result.message)},90,'ZCode Prism',64) | Out-Null`;
    await exec('powershell.exe',['-NoProfile','-NonInteractive','-EncodedCommand',Buffer.from(ps,'utf16le').toString('base64')],{windowsHide:true,timeout:95000});
  }
  return result;
}
export async function uninstall() {
  await stop();
  const shortcut=path.join(process.env.APPDATA,'Microsoft/Windows/Start Menu/Programs/ZCode (Prism).lnk');
  // Remove only the shortcut this installation owns.
  const ps=`if(Test-Path -LiteralPath ${psString(shortcut)}){$s=(New-Object -ComObject WScript.Shell).CreateShortcut(${psString(shortcut)});if($s.Arguments -eq ${psString('"'+path.join(dataDir,'LaunchZcodePrism.vbs')+'"')}){Remove-Item -LiteralPath ${psString(shortcut)}}`;
  await exec('powershell.exe',['-NoProfile','-NonInteractive','-EncodedCommand',Buffer.from(ps,'utf16le').toString('base64')],{windowsHide:true});
  return {ok:true,message:'后台和开始菜单入口已移除，配置与壁纸保留。完全退出 ZCode 后从官方入口启动，可关闭调试端口。'};
}
