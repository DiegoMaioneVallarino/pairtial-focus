// The same authorized engine as web mode, hosted by Electron's main process.
import path from 'node:path';
import {mkdir,realpath,lstat,readFile,access} from 'node:fs/promises';
import {constants} from 'node:fs';
import {randomBytes} from 'node:crypto';
import {authorizeRoots,createAgent} from '../agent/local-agent.mjs';
import {authorizeManagedDir,managedPaths,authorizeNpm} from '../agent/managed-projects.mjs';
import {authorizeBackupDir,MAX_APPLY_BODY} from '../agent/safe-apply.mjs';
import {authorizeGit} from '../agent/git-integration.mjs';
import {authorizeCommands} from '../agent/command-runner.mjs';
const readRoutes=new Set(['/v1/roots','/v1/entries','/v1/file','/v1/recovery','/v1/commands','/v1/git']);
const writeRoutes=new Set(['/v1/projects','/v1/apply','/v1/recovery','/v1/command/start','/v1/command/cancel','/v1/git/preview','/v1/git/execute']);
const queryKeys={ '/v1/roots':[], '/v1/entries':['root','path'], '/v1/file':['root','path'], '/v1/recovery':['root','id'], '/v1/commands':['root','id'], '/v1/git':['root'] };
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
 const backup=await authorizeBackupDir(backups,roots);const detected=tools??await detectTools(config);
 const {nodeExecutable,gitExecutable,npmCli}=detected;
 // Never use Electron's executable as the Node interpreter for npm or tests.
 const warnings=[];let commands;
 if(!gitExecutable)warnings.push('Git no está disponible. Puedes consultar repositorios existentes, pero no crear nuevos.');
 if(!nodeExecutable||!npmCli)warnings.push('Node/npm no está disponible. No se pueden generar plantillas nuevas.');
 if(config.commandConfig){try{if(!nodeExecutable)throw Error('Node no disponible');commands=await authorizeCommands(config.commandConfig,roots,nodeExecutable);}catch(e){warnings.push('Comandos no habilitados: '+e.message);}}
 const token=randomBytes(32).toString('hex');const server=createAgent({roots,token,port:0,backup,commands,managed,gitExecutable,gitWrite:!!gitExecutable&&config.gitWrite!==false,npmCli:nodeExecutable?npmCli:undefined,nodeExecutable,origins:[]});
 await new Promise((resolve,reject)=>{server.once('error',reject);server.listen(0,'127.0.0.1',()=>{server.removeListener('error',reject);resolve();});});
 const port=server.address().port;let closing=false,inflight=0;
 return {
  status:()=>({ready:!closing,port, warnings:[...warnings]}),
  busy:()=>inflight>0||server.isBusy(),
  async request(input){if(closing)throw Error('Glass se está cerrando.');const {route,method,body}=validateRequest(input);if(inflight>=4)throw Error('Demasiadas operaciones simultáneas.');inflight++;try{
   const timeout=method==='GET'?30000:route.startsWith('/v1/command/')?15000:180000;
   const res=await fetch(`http://127.0.0.1:${port}${route}`,{method,headers:{Authorization:`Bearer ${token}`,...(body!==undefined?{'Content-Type':'application/json'}:{})},body,redirect:'error',signal:AbortSignal.timeout(timeout)});
   const size=Number(res.headers.get('content-length')??0);if(size>limit)throw Error('Respuesta del motor demasiado grande.');
   const chunks=[];let total=0;for await(const chunk of res.body??[]){total+=chunk.byteLength;if(total>limit)throw Error('Respuesta del motor demasiado grande.');chunks.push(chunk);}
   const buffer=Buffer.concat(chunks);const bytes=buffer.buffer.slice(buffer.byteOffset,buffer.byteOffset+buffer.byteLength);
   return {status:res.status,headers:[...res.headers].filter(([name])=>['content-type','content-length','x-file-mtime'].includes(name)),bytes};
  }finally{inflight--;}},
  async close(){if(closing)return;if(inflight||server.isBusy())throw Error('Hay operaciones en curso.');closing=true;server.stopCommands();await new Promise((resolve,reject)=>{server.close(e=>e?reject(e):resolve());server.closeIdleConnections?.();});}
 };
}
