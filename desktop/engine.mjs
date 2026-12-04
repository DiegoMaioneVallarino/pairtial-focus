// The same authorized engine as web mode, invoked in-process without a listening socket.
import path from 'node:path';
import {deletionTarget} from './project-deletion.mjs';
import {localProjectRegistry} from './local-projects.mjs';
import {inspectTools,inspectProjectEnvironment} from './environment.mjs';
import {dispatchNative} from './native-transport.mjs';
import {mkdir,realpath,lstat,readFile,access} from 'node:fs/promises';
import {constants} from 'node:fs';
import {randomBytes} from 'node:crypto';
import {authorizeRoots,createAgent} from '../agent/local-agent.mjs';
import {authorizeManagedDir,managedPaths,authorizeNpm} from '../agent/managed-projects.mjs';
import {authorizeBackupDir,MAX_APPLY_BODY} from '../agent/safe-apply.mjs';
import {authorizeGit} from '../agent/git-integration.mjs';
import {nativeTools} from '../agent/native-developer.mjs';
import {authorizeCommands} from '../agent/command-runner.mjs';
const readRoutes=new Set(['/v1/roots','/v1/entries','/v1/file','/v1/recovery','/v1/commands','/v1/git']);
const writeRoutes=new Set(['/v1/projects','/v1/apply','/v1/restore','/v1/recovery','/v1/command/start','/v1/command/cancel','/v1/git/preview','/v1/git/execute']);
const queryKeys={ '/v1/roots':['refresh'], '/v1/entries':['root','path'], '/v1/file':['root','path'], '/v1/recovery':['root','id'], '/v1/commands':['root','id'], '/v1/git':['root'] };
const limit=50*1024*1024+65536;
export function validateRequest(input){
 if(!input||typeof input.route!=='string'||input.route.length>32768||!['GET','POST'].includes(input.method)||!input.route.startsWith('/v1/')||/[\\\u0000-\u001f#]/.test(input.route))throw Error('Operación local no válida.');
 const url=new URL(input.route,'http://127.0.0.1');const routes=input.method==='GET'?readRoutes:writeRoutes;
 if(url.origin!=='http://127.0.0.1'||!routes.has(url.pathname)||input.route.split('?')[0]!==url.pathname)throw Error('Operación local no autorizada.');
 if(input.method==='GET'){
  const keys=[...url.searchParams.keys()];if(input.body!==undefined||keys.some(k=>!queryKeys[url.pathname].includes(k)||url.searchParams.getAll(k).length!==1))throw Error('Parámetros no válidos.');
 }else if(url.search||typeof input.body!=='string'||Buffer.byteLength(input.body)>MAX_APPLY_BODY||!input.body.length)throw Error('Cuerpo local no válido.');
 return {route:url.pathname+url.search,method:input.method,body:input.body};
}
async function executable(candidate){try{if(!candidate||!path.isAbsolute(candidate))return;const p=await realpath(candidate);if(!(await lstat(p)).isFile()||process.platform==='win32'&&!/\.exe$/i.test(p))return;await access(p,constants.X_OK);return p;}catch{return undefined;}}
export async function findExecutable(name,extras=[],env=process.env){
 const filename=process.platform==='win32'?name+'.exe':name;
 for(const c of [...extras,...(env.PATH??env.Path??'').split(path.delimiter).map(p=>p.replace(/^"|"$/g,'')).filter(p=>path.isAbsolute(p)).map(p=>path.join(p,filename))]){const found=await executable(c);if(found)return found;}
}
export async function detectTools(config={},env=process.env){
 const win=process.platform==='win32';const programFiles=env.ProgramFiles??'C:\\Program Files';
 const nodeExecutable=config.nodeExecutable?await executable(config.nodeExecutable):await findExecutable('node',win?[path.join(programFiles,'nodejs','node.exe')]:[],env);
 const gitPath=config.gitExecutable?await executable(config.gitExecutable):await findExecutable('git',win?[path.join(programFiles,'Git','cmd','git.exe')]:[],env);
 let gitExecutable,npmCli;
 if(gitPath)try{gitExecutable=await authorizeGit(gitPath);}catch{/* capability unavailable */}
 if(nodeExecutable)for(const candidate of config.npmCli?[config.npmCli]:[path.join(path.dirname(nodeExecutable),'node_modules','npm','bin','npm-cli.js'),path.join(path.dirname(nodeExecutable),'..','lib','node_modules','npm','bin','npm-cli.js'),'/usr/share/nodejs/npm/bin/npm-cli.js']){try{npmCli=await authorizeNpm(candidate);break;}catch{/* try next */}}
 return {nodeExecutable,gitExecutable,npmCli};
}
export async function loadConfig(file){try{const stat=await lstat(file);if(!stat.isFile()||stat.isSymbolicLink()||stat.size>65536)throw Error('Configuración de escritorio inválida.');const c=JSON.parse(await readFile(file,'utf8'));if(!c||typeof c!=='object'||Array.isArray(c)||Object.keys(c).some(k=>!['roots','nodeExecutable','gitExecutable','npmCli','commandConfig','gitWrite'].includes(k))||c.roots!==undefined&&(!Array.isArray(c.roots)||c.roots.length>40||c.roots.some(p=>typeof p!=='string'||!path.isAbsolute(p)))||['nodeExecutable','gitExecutable','npmCli','commandConfig'].some(k=>c[k]!==undefined&&(typeof c[k]!=='string'||!path.isAbsolute(c[k])))||c.gitWrite!==undefined&&typeof c.gitWrite!=='boolean')throw Error('Configuración de escritorio inválida.');return c;}catch(e){if(e.code==='ENOENT')return {};throw e;}}
export async function startEngine(root,{config={},tools}={}){
 const base=await realpath(root);const repositories=path.join(base,'repositories'),backups=path.join(base,'managed-backups');
 await mkdir(backups,{recursive:true});const roots=await authorizeRoots(config.roots??[]);const managed=await authorizeManagedDir(repositories,roots,backups);
 for(const [id,r] of await authorizeRoots(await managedPaths(managed)))roots.set(id,r);
 const warnings=[];const local=await localProjectRegistry(base,roots,authorizeRoots,warnings);
 const backup=await authorizeBackupDir(backups,roots);const detected=tools??await detectTools(config);
 const {nodeExecutable,gitExecutable,npmCli}=detected;
 // Never use Electron's executable as the Node interpreter for npm or tests.
 let commands;
 if(!gitExecutable)warnings.push('Git no está disponible. No se puede consultar el historial ni operar sobre repositorios Git.');
 if(!nodeExecutable||!npmCli)warnings.push('Node/npm no está disponible. No se pueden generar plantillas nuevas.');
 if(config.commandConfig){try{if(!nodeExecutable)throw Error('Node no disponible');commands=await authorizeCommands(config.commandConfig,roots,nodeExecutable);}catch(e){warnings.push('Comandos no habilitados: '+e.message);}}
 const nativeDeveloper=await nativeTools(nodeExecutable,npmCli);
 const token=randomBytes(32).toString('hex');const server=createAgent({roots,token,port:0,backup,commands,managed,gitExecutable,gitWrite:!!gitExecutable&&config.gitWrite!==false,npmCli:nodeExecutable?npmCli:undefined,nodeExecutable,nativeDeveloper,origins:[]});
 let closing=false,inflight=0,environmentBusy=false,deleting=false;
 let toolCache,toolTime=0;
 return {
  status:()=>({ready:!closing,port:0,warnings:[...warnings],transport:'ipc'}),
  busy:()=>inflight>0||server.isBusy(),
  async adoptLocalProject(input){if(closing||inflight||server.isBusy())throw Error('Hay operaciones en curso.');inflight++;environmentBusy=true;try{return await local.add(input);}finally{environmentBusy=false;inflight--; }},
  async deleteProjectSource(rootId,{confirm,trash}){if(closing||inflight||server.isBusy())throw Error('Detén la ejecución y espera a que terminen las operaciones.');inflight++;environmentBusy=true;deleting=true;try{
   const args={rootId,roots,managed,local,base,authorizeRoots};const r=await deletionTarget(args);
   let hasGit=false;try{await lstat(path.join(r.root,'.git'));hasGit=true;}catch(e){if(e.code!=='ENOENT')throw e;}
   const checkGit=async()=>{if(!hasGit)return null;if(!gitExecutable)throw Error('No se puede comprobar Git. Conserva la carpeta.');const result=await dispatchNative(server.handleRequest,{method:'GET',route:'/v1/git?root='+rootId},token,limit);if(result.status!==200)throw Error('No se puede comprobar el estado Git. Conserva la carpeta.');const info=JSON.parse(Buffer.from(result.bytes).toString());return {head:info.head,branch:info.branch,changes:info.changes,hidden:info.hidden};};
   const before=await checkGit();const dirty=!!(before&&(before.changes.length||before.hidden));if(!await confirm(r.root,hasGit,dirty))return {deleted:false};await deletionTarget(args);const after=await checkGit();if(JSON.stringify(before)!==JSON.stringify(after))throw Error('El estado Git cambió durante la confirmación. Reintenta la eliminación.');await deletionTarget(args);await trash(r.root);roots.delete(rootId);let warning;try{if(local.has(rootId))await local.remove(rootId);}catch{warning='La carpeta fue enviada a la papelera, pero quedó una referencia local. Revisa el catálogo al reiniciar.';}return {deleted:true,warning};
  }finally{deleting=false;environmentBusy=false;inflight--;}},
  async projectPath(rootId){if(closing||typeof rootId!=='string'||!roots.has(rootId))throw Error('Proyecto no autorizado.');const r=roots.get(rootId);if(!(await authorizeRoots([r.root])).has(rootId))throw Error('La raíz autorizada cambió.');return r.root;},
  async environment(rootId){if(closing||environmentBusy||inflight||server.isBusy())throw Error('Glass está realizando otra operación. Inténtalo de nuevo.');if(rootId!==undefined&&(typeof rootId!=='string'||!roots.has(rootId)))throw Error('Proyecto no autorizado.');environmentBusy=true;inflight++;try{
   if(!toolCache||Date.now()-toolTime>15000){toolCache=await inspectTools(detected,base);toolTime=Date.now();}
   const project=rootId===undefined?null:await inspectProjectEnvironment(roots.get(rootId),toolCache,[...(commands?.values()??[])].filter(c=>c.rootId===rootId));
   return {tools:toolCache,project,checkedAt:new Date().toISOString()};
  }finally{environmentBusy=false;inflight--;}},
  async request(input){if(deleting)throw Error('Eliminación en curso.');if(closing)throw Error('Glass se está cerrando.');const request=validateRequest(input);if(environmentBusy&&request.method==='POST')throw Error('Comprobando entorno. Reintenta la operación.');if(inflight>=4)throw Error('Demasiadas operaciones simultáneas.');inflight++;try{
   return await dispatchNative(server.handleRequest,request,token,limit);
  }finally{inflight--;}},
  async close(){if(closing)return;if(inflight||server.isBusy())throw Error('Hay operaciones en curso.');closing=true;server.stopCommands();}

 };
}
