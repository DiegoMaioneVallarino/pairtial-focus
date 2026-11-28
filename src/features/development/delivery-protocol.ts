import {record,readZipEntry,scanZip,type FileRecord} from './archive';
import {inspectDeliveryPaths,type DeliverySource} from './delivery-import';
import {deliveryPath,validateDeliveryPaths} from './path-mapping';
import {excludedPath,defaultExclusions,validateInventory} from './workspace-policy';
export const PROTOCOL_MANIFEST='pairtial-delivery.json', PROTOCOL_BYTES=32*1024*1024, MANIFEST_BYTES=64*1024;
export interface ProtocolFile extends FileRecord {before:string|null}
export interface DeliveryProtocol {format:'pairtial-delivery';schemaVersion:1;deliveryId:string;contextId:string;projectId:string;version:string;intention:string;files:ProtocolFile[];requirementIds:string[];tests:{name:string;status:'passed'|'failed'|'not-run';note:string}[];commitMessage:string}
export interface ProtocolReceipt {manifest:DeliveryProtocol;manifestSha256:string}
const hash=(s:unknown):s is string=>typeof s==='string'&&/^[a-f0-9]{64}$/.test(s);
const uuid=(s:unknown):s is string=>typeof s==='string'&&/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/.test(s);
const obj=(v:unknown):Record<string,unknown>=>{if(!v||typeof v!=='object'||Array.isArray(v))throw new Error('Objeto de protocolo inválido.');return v as Record<string,unknown>;};
function keys(o:Record<string,unknown>,allowed:string[]){if(Object.keys(o).some(k=>!allowed.includes(k)))throw new Error('Campo de protocolo no admitido.');}
function text(v:unknown,max:number,empty=false):string{if(typeof v!=='string'||v.length>max||(!empty&&!v.trim())||v.includes('\0'))throw new Error('Texto de protocolo inválido o demasiado largo.');return v;}
function array(v:unknown,max:number):unknown[]{if(!Array.isArray(v)||v.length>max)throw new Error('Lista de protocolo inválida o demasiado larga.');return v;}
export function parseDeliveryManifest(bytes:ArrayBuffer):DeliveryProtocol{
 if(bytes.byteLength>MANIFEST_BYTES)throw new Error('Manifiesto superior a 64 KiB.');
 const m=obj(JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(bytes)));
 keys(m,['format','schemaVersion','deliveryId','contextId','projectId','version','intention','files','requirementIds','tests','commitMessage']);
 if(m.format!=='pairtial-delivery'||m.schemaVersion!==1||!uuid(m.deliveryId)||!uuid(m.contextId))throw new Error('Formato, esquema o identificadores de entrega no admitidos.');
 const files=array(m.files,100).map<ProtocolFile>(v=>{const f=obj(v);keys(f,['path','size','sha256','before']);const path=deliveryPath(text(f.path,1024));if(path.split('/').some(p=>p.toLowerCase()===PROTOCOL_MANIFEST)||excludedPath(path,[])||!hash(f.sha256)||(f.before!==null&&!hash(f.before))||typeof f.size!=='number'||!Number.isSafeInteger(f.size)||f.size<0||f.size>PROTOCOL_BYTES)throw new Error(`Entrada de manifiesto inválida: ${path}`);return {path,size:f.size,sha256:f.sha256,before:f.before};});
 if(!files.length||files.reduce((n,f)=>n+f.size,0)>PROTOCOL_BYTES)throw new Error('Entrega vacía o superior a 32 MiB.');validateInventory(files);validateDeliveryPaths(files);
 const requirementIds=array(m.requirementIds,100).map(v=>{const id=text(v,64);if(!/^REQ-[0-9]{3,8}$/.test(id)||Number(id.slice(4))===0)throw new Error('Identificador de requisito inválido.');return id;});if(new Set(requirementIds).size!==requirementIds.length)throw new Error('Requisito duplicado.');
 const tests=array(m.tests,40).map<DeliveryProtocol["tests"][number]>(v=>{const t=obj(v);keys(t,['name','status','note']);if(t.status!=='passed'&&t.status!=='failed'&&t.status!=='not-run')throw new Error('Estado de prueba declarado inválido.');return {name:text(t.name,200),status:t.status,note:text(t.note,1000,true)};});
 const version=text(m.version,100);if(/[\r\n]/.test(version)||version!==version.trim())throw new Error('Versión inválida.');
 const intention=text(m.intention,2000);if(intention!==intention.trim())throw new Error('Objetivo inválido.');
 return {format:'pairtial-delivery',schemaVersion:1,deliveryId:m.deliveryId,contextId:m.contextId,projectId:text(m.projectId,200),version,intention,files,requirementIds,tests,commitMessage:text(m.commitMessage,1000,true)};
}
export function validateProtocolBase(m:DeliveryProtocol,projectId:string,baseline:readonly FileRecord[],rules:readonly string[]=defaultExclusions,used:readonly string[]=[]){
 if(m.projectId!==projectId)throw new Error('La entrega pertenece a otro proyecto.');if(used.includes(m.deliveryId))throw new Error('Identificador externo de entrega ya registrado.');
 validateDeliveryPaths(m.files,baseline);for(const f of m.files){if(excludedPath(f.path,rules))throw new Error(`Ruta excluida: ${f.path}`);const b=baseline.find(x=>x.path===f.path);if((b?.sha256??null)!==f.before)throw new Error(`Base incompatible: ${f.path}. Solicita una entrega actualizada.`);}
}
export function verifyProtocolPayload(m:DeliveryProtocol,files:readonly FileRecord[]){if(files.length!==m.files.length)throw new Error('Inventario de entrega distinto del manifiesto.');const byPath=new Map(files.map(f=>[f.path,f]));for(const f of m.files){const a=byPath.get(f.path);if(!a||a.sha256!==f.sha256||a.size!==f.size)throw new Error(`Contenido no coincide con manifiesto: ${f.path}`);}}
/** Recognize reserved marker in either ZIP or extracted folder. Never silently fall back on malformed protocol. */
export async function openProtocol(source:DeliverySource,projectId:string,baseline:readonly FileRecord[],rules:readonly string[],used:readonly string[],paths?:string[]):Promise<{source:DeliverySource;receipt:ProtocolReceipt}|null>{
 const raw=paths??await inspectDeliveryPaths(source),markers=raw.filter(p=>p.split('/').pop()?.toLowerCase()===PROTOCOL_MANIFEST);
 if(!markers.length)return null;if(markers.length!==1||markers[0]!==PROTOCOL_MANIFEST)throw new Error('El manifiesto de protocolo debe estar exactamente en la raíz.');
 if(raw.length>101||new Set(raw.map(p=>p.toLowerCase())).size!==raw.length)throw new Error('Entradas de protocolo duplicadas o excesivas.');
 if(source.kind==='zip'&&source.file.size>PROTOCOL_BYTES+1024*1024)throw new Error('ZIP de protocolo demasiado grande.');
 async function read(path:string,max:number){if(source.kind==='zip')return readZipEntry(source.file,path,[],p=>p,max);const f=source.files.find(x=>x.path===path)?.file;if(!f||f.size>max)throw new Error(`Archivo ausente o demasiado grande: ${path}`);return f.arrayBuffer();}
 const bytes=await read(PROTOCOL_MANIFEST,MANIFEST_BYTES),manifest=parseDeliveryManifest(bytes);validateProtocolBase(manifest,projectId,baseline,rules,used);
 const expected=new Set([PROTOCOL_MANIFEST,...manifest.files.map(f=>`files/${f.path}`)]);if(raw.length!==expected.size||raw.some(p=>!expected.has(p)))throw new Error('El paquete contiene archivos ausentes o no declarados.');
 const files:{path:string;file:File}[]=[],actual:FileRecord[]=[];
 function capture(path:string,data:ArrayBuffer,meta:FileRecord){if(path===PROTOCOL_MANIFEST)return;const target=path.slice(6),f=manifest.files.find(f=>f.path===target);if(!f||f.size!==meta.size||f.sha256!==meta.sha256)throw new Error(`Contenido no coincide con manifiesto: ${target}`);actual.push({...meta,path:target});files.push({path:target,file:new File([data],target.split('/').pop()!)});}
 if(source.kind==='zip')await scanZip(source.file,'',[],()=>{throw new Error('Entrada protegida en el paquete.');},undefined,(meta,data)=>capture(meta.path,data,meta));
 else for(const f of manifest.files){const path=`files/${f.path}`,data=await read(path,f.size);capture(path,data,await record(path,data));}
 verifyProtocolPayload(manifest,actual);return {source:{kind:'files',name:source.name,files},receipt:{manifest,manifestSha256:(await record(PROTOCOL_MANIFEST,bytes)).sha256}};
}
