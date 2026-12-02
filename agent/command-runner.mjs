import net from 'node:net';
import {spawn,execFile} from 'node:child_process';
import {realpath,lstat,readFile} from 'node:fs/promises';
import path from 'node:path';
import {randomUUID,createHash} from 'node:crypto';
import {fileURLToPath} from 'node:url';
import {createTestReport} from './test-report.mjs';
import {backupRoot} from './safe-apply.mjs';
const MAX_LOG=32768,MAX_JOBS=40;
const same=(a,b)=>process.platform==='win32'?a.toLowerCase()===b.toLowerCase():a===b;
export async function authorizeCommands(input,roots,nodeExecutable=process.execPath){
 if(!path.isAbsolute(input))throw Error('--command-config requiere ruta absoluta.');
 const config=await realpath(input),s=await lstat(config);if(!s.isFile()||s.size>65536)throw Error('Configuración de comandos inválida.');
 for(const r of roots.values()){const rel=path.relative(r.root,config);if(!rel||!path.isAbsolute(rel)&&rel!=='..'&&!rel.startsWith('..'+path.sep))throw Error('La configuración de comandos debe estar fuera de las raíces autorizadas.');}
 const data=JSON.parse(await readFile(config,'utf8'));if(!Array.isArray(data)||!data.length||data.length>40)throw Error('Define entre 1 y 40 comandos.');
 const result=new Map();for(const row of data){
  if(!row||typeof row.root!=='string'||!path.isAbsolute(row.root)||typeof row.id!=='string'||!/^[a-zA-Z0-9_-]{1,64}$/.test(row.id)||typeof row.label!=='string'||!row.label.trim()||row.label.length>120||!Array.isArray(row.args)||row.args.length>40||row.args.some(a=>typeof a!=='string'||a.length>1024||a.includes('\0'))||!Number.isInteger(row.timeoutMs)||row.timeoutMs<100||row.timeoutMs>120000)throw Error('Definición de comando inválida.');
  const target=await realpath(row.root),root=[...roots.values()].find(r=>same(r.root,target));if(!root)throw Error('Comando para raíz no autorizada.');
  const executable=row.executable==='node'?nodeExecutable:row.executable;if(typeof executable!=='string'||!path.isAbsolute(executable))throw Error('Usa node o un ejecutable absoluto.');
  const exe=await realpath(executable),stat=await lstat(exe);if(!stat.isFile()||process.platform==='win32'&&!/\.exe$/i.test(exe))throw Error('Ejecutable nativo requerido; no se admite .cmd/.bat ni shell implícita.');
  if(row.reporter!==undefined&&(row.reporter!=='node-test'||row.executable!=='node'||row.args[0]!=='--test'||row.args.some(a=>a.startsWith('--test-reporter'))))throw Error('Reporter requiere node --test sin reporter propio.');
  if(row.mode!==undefined&&row.mode!=='task'&&row.mode!=='server')throw Error('Modo de ejecución inválido.');
  if(row.mode==='server'&&(row.executable!=='node'||!parallelPort(row)))throw Error('Servidor persistente requiere node user-test, Vite, loopback, puerto fijo y --strictPort.');
  const key=root.id+':'+row.id;if(result.has(key))throw Error('ID de comando duplicado.');const item={id:row.id,label:row.label,rootId:root.id,executable:exe,args:[...row.args],timeoutMs:row.timeoutMs,...(row.mode?{mode:row.mode}:{}),...(row.reporter?{reporter:row.reporter}:{})};item.revision=createHash('sha256').update(JSON.stringify(item)).digest('hex');result.set(key,item);
 }return result;
}
// Parallel execution is opt-in and restricted to explicitly authorized Vite ports.
export function parallelPort(cmd){const a=cmd.args??[],i=a.indexOf('--port'),h=a.indexOf('--host');if(cmd.id!=='user-test'||cmd.reporter||!a[0]?.replaceAll('\\','/').endsWith('vite/bin/vite.js')||a.length!==6||i<1||h<1||a[h+1]!=='127.0.0.1'||a.filter(x=>x==='--strictPort').length!==1||a.filter(x=>x==='--port'||x.startsWith('--port=')).length!==1||a.filter(x=>x==='--host'||x.startsWith('--host=')).length!==1||!/^\d+$/.test(a[i+1]??''))return null;const port=Number(a[i+1]);return Number.isInteger(port)&&port>=1024&&port<=65535?port:null;}
function probePort(port){return new Promise(resolve=>{const socket=net.createConnection({host:'127.0.0.1',port});const done=ok=>{socket.destroy();resolve(ok);};socket.setTimeout(500);socket.once('connect',()=>done(true));socket.once('error',()=>done(false));socket.once('timeout',()=>done(false));});}
async function freePort(port){const server=net.createServer();await new Promise((resolve,reject)=>{server.once('error',reject);server.listen(port,'127.0.0.1',()=>server.close(resolve));});}
export function createCommandRunner(commands,backup){
 const jobs=new Map(),active=new Map();
 const publicJob=(j,includeReport=true)=>{const {child,timer,killTimer,probeTimer,termination,testReport,...value}=j;return {...value,...(testReport&&includeReport?{testReport:testReport.snapshot()}:{})};};
 function list(root){return {commands:[...commands.values()].filter(c=>c.rootId===root.id),jobs:[...jobs.values()].filter(j=>j.rootId===root.id).reverse().map(j=>publicJob(j,false))};}
 function get(root,id,reject){const j=jobs.get(id);if(!j||j.rootId!==root.id)reject(404,'Ejecución no encontrada.');return j;}
 function stop(j,reason){
  if(j.state!=='running'||j.stopReason)return;j.stopReason=reason;clearTimeout(j.probeTimer);if(j.mode==='server')j.readiness='stopping';
  if(process.platform==='win32'&&j.child?.pid){
   // Absolute system executable, no shell, no user-controlled arguments. Best effort, not a Job Object.
   const systemRoot=process.env.SystemRoot??'C:\\Windows';
   j.termination=new Promise(resolve=>{execFile(path.join(systemRoot,'System32','taskkill.exe'),['/PID',String(j.child.pid),'/T','/F'],{windowsHide:true,timeout:8000},error=>{if(error){j.terminationWarning='No se confirmó la detención del árbol de procesos en Windows.';try{j.child?.kill('SIGKILL');}catch{}}resolve();});});
  }else{try{if(j.child?.pid)process.kill(-j.child.pid,'SIGKILL');}catch{try{j.child?.kill('SIGKILL');}catch{}}}
  j.killTimer=setTimeout(()=>{if(j.child&&(j.child.exitCode!==null||j.child.signalCode!==null)){j.child.stdout.destroy();j.child.stderr.destroy();}},10000);
 }
 async function start(root,body,resolveEntry,reject){
  const cmd=commands.get(root.id+':'+body?.commandId);if(!cmd||cmd.revision!==body.revision||body.confirm!==true)reject(400,'Comando no autorizado o confirmación desactualizada.');
  const persistent=cmd.mode==='server';const port=body.parallel===true||persistent?parallelPort(cmd):null;if(persistent&&!port)reject(400,'Servidor persistente inválido.');if(body.parallel===true&&!port)reject(400,'La comparación requiere Vite autorizado con host local, puerto fijo y --strictPort.');if(active.size&&(body.parallel!==true||!port||active.size>=2||[...active.values()].some(x=>!x.parallel||!x.port||x.port===port||x.rootId===root.id)))reject(409,'Ya existe una ejecución activa o el puerto está reservado.');const reservation=randomUUID();active.set(reservation,{rootId:root.id,port,parallel:body.parallel===true});
  try{await resolveEntry(root,'',true);if(backup){await backupRoot(backup);try{await lstat(path.join(backup.root,root.id+'.lock'));reject(409,'Existe una transacción pendiente de recuperación.');}catch(e){if(e.code!=='ENOENT')throw e;}}
   if(port)try{await freePort(port);}catch{reject(409,'El puerto autorizado está ocupado.');}
   const j={id:randomUUID(),...(body.parallel===true&&port?{parallelPort:port}:{}),...(persistent?{mode:'server',serverPort:port,readiness:'starting'}:{mode:'task'}),rootId:root.id,commandId:cmd.id,revision:cmd.revision,label:cmd.label,executable:cmd.executable,args:cmd.args,state:'running',startedAt:new Date().toISOString(),finishedAt:null,durationMs:null,exitCode:null,signal:null,stopReason:null,output:'',truncated:false};
   const startTime=Date.now();const reporter=cmd.reporter==='node-test'?createTestReport(root.root):null;if(reporter)j.testReport=reporter;const args=reporter?['--test',`--test-reporter=${fileURLToPath(new URL('./node-test-reporter.mjs',import.meta.url))}`,...cmd.args.slice(1)]:cmd.args;const child=spawn(cmd.executable,args,{cwd:root.root,shell:false,windowsHide:true,detached:process.platform!=='win32',stdio:['ignore','pipe','pipe']});j.child=child;jobs.set(j.id,j);while(jobs.size>MAX_JOBS){const expired=[...jobs.values()].find(x=>x.state!=='running');if(!expired)break;jobs.delete(expired.id); }
   let remaining=MAX_LOG;const append=(channel,b)=>{if(persistent){const chunk=Buffer.concat([Buffer.from(j.output),Buffer.from(`[${channel}] `),b.subarray(Math.max(0,b.length-MAX_LOG))]);if(chunk.length>MAX_LOG||b.length>MAX_LOG)j.truncated=true;j.output=chunk.subarray(Math.max(0,chunk.length-MAX_LOG+4)).toString('utf8').replace(/\x1b\[[0-?]*[ -/]*[@-~]/g,'').replace(/[\x00-\x08\x0b\x0c\x0e-\x1f\x7f]/g,'');return;}if(!remaining){j.truncated=true;return;}const prefix=Buffer.from(`[${channel}] `);const chunk=Buffer.concat([prefix,b]);const kept=chunk.subarray(0,remaining);remaining-=kept.length;j.output+=kept.toString('utf8').replace(/\x1b\[[0-?]*[ -/]*[@-~]/g,'').replace(/[\x00-\x08\x0b\x0c\x0e-\x1f\x7f]/g,'');if(Buffer.byteLength(j.output)>MAX_LOG){j.output=Buffer.from(j.output).subarray(0,MAX_LOG-4).toString('utf8');remaining=0;j.truncated=true;}if(kept.length<chunk.length)j.truncated=true;};child.stdout.on('data',b=>reporter?reporter.write(b):append('out',b));child.stderr.on('data',b=>append('err',b));
   child.once('error',e=>{append('agent',Buffer.from(e.message));j.stopReason??='spawn-error';});
   child.once('close',async(code,signal)=>{reporter?.end();clearTimeout(j.timer);clearTimeout(j.killTimer);clearTimeout(j.probeTimer);await j.termination;if(persistent)j.readiness='stopped';j.exitCode=code;j.signal=signal;j.finishedAt=new Date().toISOString();j.durationMs=Date.now()-startTime;j.state=j.stopReason==='cancelled'?'cancelled':j.stopReason==='timeout'?'timeout':j.stopReason==='spawn-error'?'error':code===0?'passed':'failed';active.delete(reservation);delete j.child;delete j.timer;delete j.killTimer;});
   j.timer=setTimeout(()=>stop(j,'timeout'),cmd.timeoutMs);if(persistent){const probe=async()=>{if(j.state!=='running'||j.stopReason||child.exitCode!==null||child.signalCode!==null)return;const ready=await probePort(port);if(j.state!=='running'||j.stopReason||child.exitCode!==null||child.signalCode!==null)return;if(ready){clearTimeout(j.timer);j.readiness='ready';}else if(j.readiness!=='starting')j.readiness='unavailable';j.probeTimer=setTimeout(()=>void probe(),750);};j.probeTimer=setTimeout(()=>void probe(),100);}return publicJob(j);
  }catch(e){active.delete(reservation);throw e;}
 }
 return {busy:()=>active.size>0,list,inspect:(root,id,reject)=>publicJob(get(root,id,reject)),start,cancel:(root,id,reject)=>{const j=get(root,id,reject);stop(j,'cancelled');return publicJob(j);},shutdown:()=>{for(const j of jobs.values())stop(j,'cancelled');}};
}
