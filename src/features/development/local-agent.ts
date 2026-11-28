import type {DirectoryHandle} from './workspace-binding';
import {safePath} from './archive';
export interface AgentRoot {id:string;name:string}
interface Connection {port:number;token:string;roots:AgentRoot[]}
let connection:Connection|undefined;
const prefix='agent:';
export const isAgentHandle=(id?:string)=>!!id?.startsWith(prefix);
export const agentHandleId=(id:string)=>prefix+id;
export function agentConnection(){return connection?{port:connection.port,roots:connection.roots.map(r=>({...r}))}:undefined;}
export function disconnectAgent(){connection=undefined;}
async function request(c:Pick<Connection,'port'|'token'>,route:string,query?:Record<string,string>){const u=new URL(`http://127.0.0.1:${c.port}${route}`);if(query)u.search=new URLSearchParams(query).toString();const res=await fetch(u,{headers:{Authorization:`Bearer ${c.token}`},cache:'no-store',credentials:'omit',redirect:'error',signal:AbortSignal.timeout(30000)});if(!res.ok){let message=`Agente: HTTP ${res.status}`;try{const body=await res.json();if(typeof body.error==='string')message=body.error;}catch{/* no body */}throw new Error(message);}return res;}
export async function connectAgent(port:number,token:string){if(!Number.isInteger(port)||port<1024||port>65535||!/^[a-f0-9]{64}$/.test(token))throw new Error('Puerto o token inválido.');const next={port,token,roots:[] as AgentRoot[]};const data=await (await request(next,'/v1/roots')).json();if(data.protocol!==1||data.mode!=='read-only'||!Array.isArray(data.roots)||data.roots.some((r:AgentRoot)=>typeof r.name!=='string'||!/^[a-f0-9]{64}$/.test(r.id)))throw new Error('Protocolo del agente incompatible.');next.roots=data.roots;connection=next;return agentConnection()!;}
function current(c:Connection){if(c!==connection)throw new Error('La conexión cambió. Reconecta el agente.');return c;}
class RemoteDirectory implements DirectoryHandle{readonly kind='directory' as const;constructor(private c:Connection,private root:AgentRoot,private relative:string,readonly name:string){}get id(){return agentHandleId(this.root.id);}
 async queryPermission(_options:{mode:'read'}):Promise<PermissionState>{return this.c===connection?'granted':'denied';}
 async requestPermission(options:{mode:'read'}){return this.queryPermission(options);}
 async isSameEntry(other:DirectoryHandle){return other instanceof RemoteDirectory&&this.id===other.id&&this.relative===other.relative;}
 async *values(){const q={root:this.root.id,path:this.relative};const data=await (await request(current(this.c),'/v1/entries',q)).json();if(!Array.isArray(data.entries)||data.entries.length>10000)throw new Error('Respuesta de directorio inválida.');for(const e of data.entries){if(typeof e.name!=='string'||e.name.includes('/')||safePath(e.name)!==e.name||!['file','directory'].includes(e.kind))throw new Error('Entrada del agente inválida.');const p=this.relative?this.relative+'/'+e.name:e.name;if(e.kind==='directory')yield new RemoteDirectory(this.c,this.root,p,e.name);else{const name:string=e.name;yield {kind:'file' as const,name,getFile:async()=>{const r=await request(current(this.c),'/v1/file',{root:this.root.id,path:p});const declared=Number(r.headers.get('Content-Length'));if(!Number.isSafeInteger(declared)||declared<0||declared>50*1024*1024)throw new Error('Tamaño de archivo inválido.');const bytes=await r.arrayBuffer();if(bytes.byteLength!==declared)throw new Error('Lectura incompleta.');return new File([bytes],name,{lastModified:Number(r.headers.get('X-File-Mtime'))||0});}};}}}
}
export function openAgentRoot(id:string):DirectoryHandle|undefined{const c=connection;if(!c)return;const root=c.roots.find(r=>agentHandleId(r.id)===id);return root?new RemoteDirectory(c,root,'',root.name):undefined;}
export function remoteRootId(root:DirectoryHandle){return root instanceof RemoteDirectory?root.id:undefined;}
