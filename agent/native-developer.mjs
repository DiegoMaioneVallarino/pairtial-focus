// Desktop-only fixed native CMD actions. Renderer never supplies executable, shell text or cwd.
import path from 'node:path';
import {createHash} from 'node:crypto';
import {lstat,realpath} from 'node:fs/promises';
export const nativeIds=['native-dev','native-install','native-terminal'];
export async function nativeTools(nodeExecutable,npmCli){
 if(process.platform!=='win32')return undefined;
 const system=process.env.SystemRoot??'C:\\Windows';
 try{const cmd=await realpath(path.join(system,'System32','cmd.exe')),powershell=await realpath(path.join(system,'System32','WindowsPowerShell','v1.0','powershell.exe'));if(!(await lstat(cmd)).isFile()||!(await lstat(powershell)).isFile())return;return {cmd,powershell,nodeExecutable,npmCli};}catch{return undefined;}
}
export function nativeCommands(root,tools,manifest,manifestHash=''){
 if(!tools)return [];
 const make=(id,label,args,mode,port)=>{const row={id,label,rootId:root.id,executable:tools.cmd,args,timeoutMs:120000,mode,nativeConsole:true,...(port?{serverPort:port}:{})};return {...row,revision:createHash('sha256').update(JSON.stringify([row,manifestHash,tools])).digest('hex')};};
 const result=[make('native-terminal','Abrir CMD',[],'task')];
 if(!tools.nodeExecutable||!tools.npmCli||!manifest||typeof manifest!=='object'||Array.isArray(manifest))return result;
 if(manifest.packageManager&&!/^npm@/.test(manifest.packageManager)||manifest.workspaces)return result;
 result.push(make('native-install','npm install',['install'],'task'));
 const deps={...manifest.dependencies,...manifest.devDependencies};
 if(typeof manifest.scripts?.dev==='string'&&manifest.scripts.dev.trim()==='vite'&&Object.hasOwn(deps,'vite'))result.push(make('native-dev','npm run dev',['run','dev','--','--host','127.0.0.1','--port','5173','--strictPort'],'server',5173));
 return result;
}
export function nativeSpawnSpec(cmd,root,tools){
 if(!nativeIds.includes(cmd.id)||!cmd.nativeConsole||!tools)throw Error('Acción CMD no autorizada.');
 // Start-Process creates a real console without redirecting stdout/stderr to NUL or Electron.
 // The wrapper reports the child PID and waits, allowing the existing runner to supervise it.
 const port=cmd.serverPort??5173;if(cmd.id==='native-dev'&&(!Number.isInteger(port)||port<5173||port>5183))throw Error('Puerto Vite fuera del rango autorizado.');
 const line=cmd.id==='native-terminal'?'/d /k':cmd.id==='native-install'?'/d /s /c ""%GLASS_DEV_NODE%" "%GLASS_DEV_NPM%" install"':`/d /s /c ""%GLASS_DEV_NODE%" "%GLASS_DEV_NPM%" run dev -- --host 127.0.0.1 --port ${port} --strictPort"`;
 const script="$ErrorActionPreference='Stop'; $p=Start-Process -FilePath $env:GLASS_DEV_CMD -ArgumentList $env:GLASS_DEV_LINE -WorkingDirectory $env:GLASS_DEV_ROOT -PassThru; [Console]::WriteLine('GLASS_CMD_PID:' + $p.Id); [Console]::Out.Flush(); $p.WaitForExit(); exit $p.ExitCode";
 const env=Object.fromEntries(Object.entries(process.env).filter(([k])=>!['ELECTRON_RUN_AS_NODE','NODE_OPTIONS','NODE_PATH'].includes(k.toUpperCase())&&!k.toUpperCase().startsWith('GLASS_DEV_')));
 return {executable:tools.powershell,args:['-NoLogo','-NoProfile','-NonInteractive','-EncodedCommand',Buffer.from(script,'utf16le').toString('base64')],options:{cwd:root.root,shell:false,windowsHide:true,stdio:['ignore','pipe','pipe'],env:{...env,...(tools.nodeExecutable?{[Object.keys(env).find(k=>k.toUpperCase()==='PATH')??'PATH']:path.dirname(tools.nodeExecutable)+path.delimiter+(env[Object.keys(env).find(k=>k.toUpperCase()==='PATH')]??'')}:{}),GLASS_DEV_CMD:tools.cmd,GLASS_DEV_LINE:line,GLASS_DEV_ROOT:root.root,GLASS_DEV_NODE:tools.nodeExecutable??'',GLASS_DEV_NPM:tools.npmCli??''}}};
}
