import {record,type FileRecord,type CaptureFile} from './archive';
import {analyzeDelivery,type DeliverySource} from './delivery-import';
import {deliveryPath,validateDeliveryPaths} from './path-mapping';
import {excludedPath,validateInventory,workspaceLimits} from './workspace-policy';
import {scanDirectory,type DirectoryHandle} from './workspace-binding';
import {makeBinaryZip} from './context-export';

export interface SnapshotManifest {
 schema:1; id:string; projectId:string; kind:'workspace'|'delivery'; label:string; createdAt:string;
 chain?:import('./build-chain').ChainArchive;
 saveSlot?:boolean; intention?:string; sourceDeliveryId?:string; coverEvidenceId?:string;
 rootName?:string; rootHandleId?:string; deliveryId?:string; version?:string; exclusions:string[]; files:FileRecord[];
}
export type CapturedSnapshot={files:FileRecord[];blobs:Map<string,Blob>};
export function captureCollector(){
 const blobs=new Map<string,Blob>();let total=0;
 const capture:CaptureFile=(f,bytes)=>{if(bytes.byteLength!==f.size)throw new Error('Tamaño capturado inconsistente.');total+=f.size;if(total>workspaceLimits.totalBytes)throw new Error('Snapshot demasiado grande.');if(!blobs.has(f.sha256))blobs.set(f.sha256,new Blob([bytes]));};
 return {blobs,capture};
}
export function sameInventory(a:readonly FileRecord[],b:readonly FileRecord[]){const m=new Map(a.map(f=>[f.path,f]));return a.length===b.length&&m.size===a.length&&new Set(b.map(f=>f.path)).size===b.length&&b.every(f=>m.get(f.path)?.sha256===f.sha256&&m.get(f.path)?.size===f.size);}
export async function captureWorkspace(root:DirectoryHandle,rules:readonly string[],progress?:(n:number)=>void):Promise<CapturedSnapshot>{
 const c=captureCollector();const files=await scanDirectory(root,rules,progress,c.capture);validateDeliveryPaths(files);return {files,blobs:c.blobs};
}
export async function captureDelivery(source:DeliverySource,baseline:FileRecord[],prefix:string,full:boolean,rules:readonly string[],strip:number,expected:FileRecord[]):Promise<CapturedSnapshot>{
 const c=captureCollector();const {files}=await analyzeDelivery(source,baseline,prefix,full,rules,strip,c.capture);if(!sameInventory(expected,files))throw new Error('La entrega cambió desde el análisis. Vuelve a analizar.');return {files,blobs:c.blobs};
}
export function createSnapshot(projectId:string,kind:SnapshotManifest['kind'],label:string,files:FileRecord[],exclusions:readonly string[],details:Pick<SnapshotManifest,'rootName'|'rootHandleId'|'deliveryId'|'version'>={}):SnapshotManifest{
 return {schema:1,id:crypto.randomUUID(),projectId,kind,label:label.trim().slice(0,200)||'Snapshot',createdAt:new Date().toISOString(),exclusions:[...exclusions],files:files.map(f=>({...f})).sort((a,b)=>a.path.localeCompare(b.path)),...details};
}
export function validateManifest(m:SnapshotManifest){
 if(m.schema!==1||!m.projectId||!m.id||!['workspace','delivery'].includes(m.kind))throw new Error('Manifiesto inválido.');
 if(m.chain){const c=m.chain;if(m.kind!=='delivery'||m.deliveryId||!m.version||c.schema!==1||typeof c.chainId!=='string'||!c.chainId||!Number.isInteger(c.position)||c.position<1||c.position>100||typeof c.archive!=='string'||!c.archive||typeof c.full!=='boolean'||!Number.isInteger(c.strip)||c.strip<0||c.strip>16||typeof c.policy?.testEach!=='boolean'||!['ask','skip'].includes(c.policy?.onError))throw Error('Metadatos de cadena inválidos.');}
 validateInventory(m.files);validateDeliveryPaths(m.files);
 for(const f of m.files){deliveryPath(f.path);if(excludedPath(f.path,m.exclusions)||!Number.isSafeInteger(f.size)||f.size<0||!/^([a-f0-9]{64})$/.test(f.sha256))throw new Error(`Entrada de snapshot inválida: ${f.path}`);}
}
export async function verifiedBlob(meta:FileRecord,blob:Blob|undefined):Promise<Blob>{
 if(!blob||blob.size!==meta.size)throw new Error(`Contenido ausente o tamaño incorrecto: ${meta.path}`);
 const check=await record(meta.path,await blob.arrayBuffer());if(check.sha256!==meta.sha256)throw new Error(`Integridad incorrecta: ${meta.path}`);return blob;
}
export function snapshotStats(items:readonly SnapshotManifest[]){const unique=new Map<string,number>();let logical=0;for(const s of items)for(const f of s.files){logical+=f.size;unique.set(f.sha256,f.size);}const stored=[...unique.values()].reduce((a,b)=>a+b,0);return {snapshots:items.length,unique:unique.size,logical,stored,saved:logical-stored};}
const DB='pairtial-snapshot-storage';
function database():Promise<IDBDatabase>{return new Promise((resolve,reject)=>{const r=indexedDB.open(DB,1);r.onupgradeneeded=()=>{const d=r.result;d.createObjectStore('manifests',{keyPath:'id'}).createIndex('projectId','projectId');d.createObjectStore('blobs');};r.onsuccess=()=>resolve(r.result);r.onerror=()=>reject(r.error);r.onblocked=()=>reject(new Error('Almacenamiento de snapshots bloqueado.'));});}
function request<T>(r:IDBRequest<T>):Promise<T>{return new Promise((resolve,reject)=>{r.onsuccess=()=>resolve(r.result);r.onerror=()=>reject(r.error);});}
async function read<T>(store:string,fn:(s:IDBObjectStore)=>IDBRequest<T>):Promise<T>{const d=await database();try{return await request(fn(d.transaction(store,'readonly').objectStore(store)));}finally{d.close();}}
/** Validate bytes before opening one transaction for both immutable manifest and content. */
export async function saveSnapshot(m:SnapshotManifest,c:CapturedSnapshot):Promise<void>{
 validateManifest(m);if(!sameInventory(m.files,c.files))throw new Error('Manifiesto y captura no coinciden.');
 const unique=new Map(m.files.map(f=>[f.sha256,f]));
 for(const f of m.files)if(unique.get(f.sha256)?.size!==f.size)throw new Error('Tamaños incompatibles para un hash.');
 for(const f of unique.values())await verifiedBlob(f,c.blobs.get(f.sha256));
 const d=await database();try{await new Promise<void>((resolve,reject)=>{
  const tx=d.transaction(['manifests','blobs'],'readwrite');const blobs=tx.objectStore('blobs');
  tx.oncomplete=()=>resolve();tx.onabort=()=>reject(tx.error??new Error('No se guardó el snapshot.'));tx.onerror=()=>reject(tx.error??new Error('Error al guardar snapshot.'));
  // Content key is scoped to project; repeated content occupies one record.
  for(const [hash] of unique)blobs.put(c.blobs.get(hash)!,[m.projectId,hash]);
  tx.objectStore('manifests').add(m);
 });}finally{d.close();}
 if(typeof window!=='undefined')window.dispatchEvent(new Event('pairtial-snapshots-changed'));
}
export async function listSnapshots(projectId:string):Promise<SnapshotManifest[]>{const items=await read('manifests',s=>s.index('projectId').getAll(projectId)) as SnapshotManifest[];return items.sort((a,b)=>b.createdAt.localeCompare(a.createdAt)||b.id.localeCompare(a.id));}
export async function getSnapshot(projectId:string,id:string):Promise<SnapshotManifest|undefined>{const m=await read('manifests',s=>s.get(id)) as SnapshotManifest|undefined;return m?.projectId===projectId?m:undefined;}
async function readVerifiedContent(projectId:string,f:FileRecord):Promise<Blob>{const blob=await read('blobs',s=>s.get([projectId,f.sha256])) as Blob|undefined;return verifiedBlob(f,blob);}
/** Lookup reference content by project-scoped hash; absence is not a reconstructed base. */
export async function readReferenceBlob(projectId:string,f:FileRecord):Promise<Blob|undefined>{const blob=await read('blobs',s=>s.get([projectId,f.sha256])) as Blob|undefined;return blob===undefined?undefined:verifiedBlob(f,blob);}
export async function readSnapshotFile(m:SnapshotManifest,path:string):Promise<Blob>{validateManifest(m);const f=m.files.find(x=>x.path===path);if(!f)throw new Error('El archivo no pertenece al snapshot.');return readVerifiedContent(m.projectId,f);}
export async function verifySnapshot(m:SnapshotManifest,progress?:(n:number)=>void){validateManifest(m);const unique=new Map(m.files.map(f=>[f.sha256,f]));let n=0;for(const f of unique.values()){await readVerifiedContent(m.projectId,f);progress?.(++n);}return n;}
/** ZIP with original mapped paths; manifest is placed outside the files/ tree to avoid collisions. */
export async function exportSnapshot(m:SnapshotManifest,progress?:(n:number)=>void):Promise<Blob>{
 validateManifest(m);const enc=new TextEncoder();const entries=[{path:'snapshot-manifest.json',data:enc.encode(JSON.stringify(m,null,2))}];let n=0;
 for(const f of m.files){const blob=await readVerifiedContent(m.projectId,f);entries.push({path:`files/${f.path}`,data:new Uint8Array(await blob.arrayBuffer())});progress?.(++n);}
 return new Blob([makeBinaryZip(entries,workspaceLimits.totalBytes+8*1024*1024)],{type:'application/zip'});
}
