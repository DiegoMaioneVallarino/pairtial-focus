import type {DirectoryHandle} from './workspace-binding';
import {safePath} from './archive';
export interface AgentRoot {id:string;name:string}
interface Connection {port:number;token:string;roots:AgentRoot[];mode:'read-only'|'safe-apply';commands?:boolean}
let connection:Connection|undefined;
const prefix='agent:';
export const isAgentHandle=(id?:string)=>!!id?.startsWith(prefix);
export const agentHandleId=(id:string)=>prefix+id;
export function agentConnection(){return connection?{port:connection.port,mode:connection.mode,commands:!!connection.commands,roots:connection.roots.map(r=>({...r}))}:undefined;}
export function disconnectAgent(){connection=undefined;}
async function request(c:Pick<Connection,'port'|'token'>,route:string,query?:Record<string,string>){const u=new URL(`http://127.0.0.1:${c.port}${route}`);if(query)u.search=new URLSearchParams(query).toString();const res=await fetch(u,{headers:{Authorization:`Bearer ${c.token}`},cache:'no-store',credentials:'omit',redirect:'error',signal:AbortSignal.timeout(30000)});if(!res.ok){let message=`Agente: HTTP ${res.status}`;try{const body=await res.json();if(typeof body.error==='string')message=body.error;}catch{/* no body */}throw new Error(message);}return res;}
export async function connectAgent(port:number,token:string){if(!Number.isInteger(port)||port<1024||port>65535||!/^[a-f0-9]{64}$/.test(token))throw new Error('Puerto o token inválido.');const next={port,token,roots:[] as AgentRoot[],mode:'read-only' as Connection['mode'],commands:false};const data=await (await request(next,'/v1/roots')).json();if(data.protocol!==1||!['read-only','safe-apply'].includes(data.mode)||!Array.isArray(data.roots)||data.roots.some((r:AgentRoot)=>typeof r.name!=='string'||!/^[a-f0-9]{64}$/.test(r.id)))throw new Error('Protocolo del agente incompatible.');next.roots=data.roots;next.mode=data.mode;next.commands=data.commands===true;connection=next;return agentConnection()!;}
function current(c:Connection){if(c!==connection)throw new Error('La conexión cambió. Reconecta el agente.');return c;}
class RemoteDirectory implements DirectoryHandle{readonly kind='directory' as const;constructor(private c:Connection,private root:AgentRoot,private relative:string,readonly name:string){}get id(){return agentHandleId(this.root.id);}
 async queryPermission(_options:{mode:'read'}):Promise<PermissionState>{return this.c===connection?'granted':'denied';}
 async requestPermission(options:{mode:'read'}){return this.queryPermission(options);}
 async isSameEntry(other:DirectoryHandle){return other instanceof RemoteDirectory&&this.id===other.id&&this.relative===other.relative;}
 async *values(){const q={root:this.root.id,path:this.relative};const data=await (await request(current(this.c),'/v1/entries',q)).json();if(!Array.isArray(data.entries)||data.entries.length>10000)throw new Error('Respuesta de directorio inválida.');for(const e of data.entries){if(typeof e.name!=='string'||e.name.includes('/')||safePath(e.name)!==e.name||!['file','directory'].includes(e.kind))throw new Error('Entrada del agente inválida.');const p=this.relative?this.relative+'/'+e.name:e.name;if(e.kind==='directory')yield new RemoteDirectory(this.c,this.root,p,e.name);else{const name:string=e.name;yield {kind:'file' as const,name,getFile:async()=>{const r=await request(current(this.c),'/v1/file',{root:this.root.id,path:p});const declared=Number(r.headers.get('Content-Length'));if(!Number.isSafeInteger(declared)||declared<0||declared>50*1024*1024)throw new Error('Tamaño de archivo inválido.');const bytes=await r.arrayBuffer();if(bytes.byteLength!==declared)throw new Error('Lectura incompleta.');return new File([bytes],name,{lastModified:Number(r.headers.get('X-File-Mtime'))||0});}};}}}
}
export function openAgentRoot(id:string):DirectoryHandle|undefined{const c=connection;if(!c)return;const root=c.roots.find(r=>agentHandleId(r.id)===id);return root?new RemoteDirectory(c,root,'',root.name):undefined;}
export function remoteRootId(root:DirectoryHandle){return root instanceof RemoteDirectory?root.id:undefined;}

export interface AgentApplyFile {path:string;before:string|null;after:string;size:number;data:string}
export interface AgentApplyReceipt {id:string;deliveryId:string;rootId:string;backupName:string;files:{path:string;sha256:string}[];completedAt:string}
export async function applyAgent(handleId:string,deliveryId:string,files:AgentApplyFile[]):Promise<AgentApplyReceipt>{
 const c=connection,root=c?.roots.find(r=>agentHandleId(r.id)===handleId);if(!c||c.mode!=='safe-apply'||!root)throw new Error('Conecta el agente con escritura autorizada para esta raíz.');
 const res=await fetch(`http://127.0.0.1:${c.port}/v1/apply`,{method:'POST',headers:{Authorization:`Bearer ${c.token}`,'Content-Type':'application/json'},body:JSON.stringify({root:root.id,deliveryId,files}),cache:'no-store',credentials:'omit',redirect:'error',signal:AbortSignal.timeout(180000)});
 const data=await res.json();if(!res.ok)throw new Error(typeof data.error==='string'?data.error:`Agente: HTTP ${res.status}`);
 const expected=new Map(files.map(f=>[f.path,f.after]));if(data.deliveryId!==deliveryId||data.rootId!==root.id||typeof data.id!=='string'||data.backupName!==`apply-${data.id}`||typeof data.completedAt!=='string'||!Array.isArray(data.files)||data.files.length!==files.length||new Set(data.files.map((f:{path:string})=>f.path)).size!==files.length||data.files.some((f:{path:string;sha256:string})=>expected.get(f.path)!==f.sha256))throw new Error('Respuesta de aplicación incompatible. Comprueba el disco antes de reintentar.');return data;
}

export type RecoveryState='prepared'|'applying'|'interrupted'|'recovering'|'rolled-back'|'complete';
export type RecoveryLock='none'|'active'|'unknown'|'guarded'|'recoverable';
export interface RecoveryTransaction {id:string;deliveryId:string;state:RecoveryState;createdAt:string;files:number}
export interface RecoveryList {lock:RecoveryLock;lockedId:string|null;unreadable:number;transactions:RecoveryTransaction[];total:number}
export interface RecoveryFile {path:string;before:string|null;after:string;current:string|null;status:'original'|'applied'|'divergent'|'blocked';backupOk:boolean}
export interface RecoveryPreview {id:string;deliveryId:string;createdAt:string;state:RecoveryState;files:RecoveryFile[];action:'rollback'|'release'|null;fingerprint:string;lock:RecoveryLock;allOriginal:boolean;allAfter:boolean}
function recoveryConnection(handleId:string){const c=connection,root=c?.roots.find(r=>agentHandleId(r.id)===handleId);if(!c||c.mode!=='safe-apply'||!root)throw new Error('Conecta el agente con la carpeta de respaldos original.');return {c,root};}
export async function listRecovery(handleId:string):Promise<RecoveryList>{const {c,root}=recoveryConnection(handleId);return (await request(c,'/v1/recovery',{root:root.id})).json();}
export async function inspectRecovery(handleId:string,id:string):Promise<RecoveryPreview>{const {c,root}=recoveryConnection(handleId);return (await request(c,'/v1/recovery',{root:root.id,id})).json();}
export async function executeRecovery(handleId:string,preview:RecoveryPreview):Promise<{id:string;deliveryId:string;state:RecoveryState;unlocked:boolean}>{const {c,root}=recoveryConnection(handleId);if(!preview.action)throw new Error('No existe un plan recuperable.');const res=await fetch(`http://127.0.0.1:${c.port}/v1/recovery`,{method:'POST',headers:{Authorization:`Bearer ${c.token}`,'Content-Type':'application/json'},body:JSON.stringify({root:root.id,id:preview.id,action:preview.action,fingerprint:preview.fingerprint}),cache:'no-store',credentials:'omit',redirect:'error',signal:AbortSignal.timeout(180000)});const data=await res.json();if(!res.ok)throw new Error(typeof data.error==='string'?data.error:`Agente: HTTP ${res.status}`);if(data.id!==preview.id||data.deliveryId!==preview.deliveryId||!['complete','rolled-back'].includes(data.state)||data.unlocked!==true)throw new Error('Respuesta de recuperación incierta. Inspecciona nuevamente el diario.');return data;}

export interface AuthorizedCommand {id:string;label:string;rootId:string;executable:string;args:string[];timeoutMs:number;revision:string}
export type CommandState='running'|'passed'|'failed'|'cancelled'|'timeout'|'error';
export interface CommandJob {id:string;rootId:string;commandId:string;revision:string;label:string;executable:string;args:string[];state:CommandState;startedAt:string;finishedAt:string|null;durationMs:number|null;exitCode:number|null;signal:string|null;stopReason:string|null;output:string;truncated:boolean}
function commandConnection(handleId:string){const c=connection,root=c?.roots.find(r=>agentHandleId(r.id)===handleId);if(!c?.commands||!root)throw new Error('Conecta un agente con --command-config y la raíz autorizada.');return {c,root};}
export async function listCommands(handleId:string):Promise<{commands:AuthorizedCommand[];jobs:CommandJob[]}>{const {c,root}=commandConnection(handleId);return (await request(c,'/v1/commands',{root:root.id})).json();}
export async function inspectCommand(handleId:string,id:string):Promise<CommandJob>{const {c,root}=commandConnection(handleId);return (await request(c,'/v1/commands',{root:root.id,id})).json();}
async function commandPost(handleId:string,route:string,body:Record<string,unknown>):Promise<CommandJob>{const {c,root}=commandConnection(handleId);const res=await fetch(`http://127.0.0.1:${c.port}/v1/command/${route}`,{method:'POST',headers:{Authorization:`Bearer ${c.token}`,'Content-Type':'application/json'},body:JSON.stringify({...body,root:root.id}),cache:'no-store',credentials:'omit',redirect:'error',signal:AbortSignal.timeout(15000)});const data=await res.json();if(!res.ok)throw new Error(data.error??`HTTP ${res.status}`);return data;}
export const startCommand=(handleId:string,command:AuthorizedCommand)=>commandPost(handleId,'start',{commandId:command.id,revision:command.revision,confirm:true});
export const cancelCommand=(handleId:string,id:string)=>commandPost(handleId,'cancel',{id});
