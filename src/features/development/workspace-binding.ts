import {isAgentHandle,openAgentRoot,remoteRootId} from './local-agent';
import {record,safePath,type FileRecord,type CaptureFile} from './archive';
import {excludedPath,validateInventory,workspaceLimits} from './workspace-policy';
// Structural interfaces keep the Chromium File System Access extensions isolated.
export interface DirectoryHandle {
 kind:'directory'; name:string;
 values():AsyncIterable<DirectoryHandle|{kind:'file';name:string;getFile():Promise<File>}>;
 queryPermission(options:{mode:'read'}):Promise<PermissionState>;
 requestPermission(options:{mode:'read'}):Promise<PermissionState>;
 isSameEntry(other:DirectoryHandle):Promise<boolean>;
}
type PickerWindow=Window & {showDirectoryPicker?:(options:{mode:'read';id?:string})=>Promise<DirectoryHandle>};
export function canBindDirectory(){return typeof (window as PickerWindow).showDirectoryPicker==='function';}
export function pickDirectory(){const picker=(window as PickerWindow).showDirectoryPicker;if(!picker)throw new Error('Este navegador no admite vinculación persistente. Usa el escaneo manual.');return picker.call(window,{mode:'read',id:'pairtial-workspace'});}
export async function ensureReadPermission(handle:DirectoryHandle){if(await handle.queryPermission({mode:'read'})==='granted')return;if(await handle.requestPermission({mode:'read'})!=='granted')throw new Error('Permiso de lectura no concedido.');}
export async function scanDirectory(root:DirectoryHandle,rules:readonly string[],progress?:(count:number)=>void,capture?:CaptureFile):Promise<FileRecord[]>{
 const result:FileRecord[]=[];let total=0;
 async function walk(dir:DirectoryHandle,prefix:string,depth:number){
  if(depth>64)throw new Error('Carpeta demasiado profunda.');
  for await(const entry of dir.values()){
   const path=safePath(prefix+entry.name);if(excludedPath(path,rules))continue;
   if(entry.kind==='directory'){await walk(entry,path+'/',depth+1);continue;}
   const file=await entry.getFile();total+=file.size;
   if(result.length>=workspaceLimits.files||file.size>workspaceLimits.fileBytes||total>workspaceLimits.totalBytes)throw new Error('Límite de inventario excedido; configura exclusiones.');
   const bytes=await file.arrayBuffer();if(bytes.byteLength!==file.size)throw new Error("El archivo cambió durante la lectura.");const meta=await record(path,bytes);result.push(meta);capture?.(meta,bytes);progress?.(result.length);
  }
 }
 await walk(root,'',0);validateInventory(result);return result.sort((a,b)=>a.path.localeCompare(b.path));
}
function db():Promise<IDBDatabase>{return new Promise((resolve,reject)=>{const r=indexedDB.open('pairtial-workspace-handles',1);r.onupgradeneeded=()=>r.result.createObjectStore('roots');r.onsuccess=()=>resolve(r.result);r.onerror=()=>reject(r.error);r.onblocked=()=>reject(new Error('Almacenamiento de carpetas bloqueado.'));});}
async function access<T>(mode:IDBTransactionMode,fn:(store:IDBObjectStore)=>IDBRequest<T>):Promise<T>{const d=await db();try{return await new Promise<T>((resolve,reject)=>{const tx=d.transaction('roots',mode);const r=fn(tx.objectStore('roots'));tx.oncomplete=()=>resolve(r.result);tx.onerror=()=>reject(tx.error);tx.onabort=()=>reject(tx.error??new Error('Operación cancelada.'));});}finally{d.close();}}
export const loadRoot=(id:string):Promise<DirectoryHandle|undefined>=>isAgentHandle(id)?Promise.resolve(openAgentRoot(id)):access('readonly',s=>s.get(id));
export const saveRoot=async(id:string,handle:DirectoryHandle)=>{if(isAgentHandle(id)){if(remoteRootId(handle)!==id||!openAgentRoot(id))throw new Error('Reconecta la raíz autorizada del agente.');return;}if(remoteRootId(handle))throw new Error('Identificador de agente inválido.');await access('readwrite',s=>s.put(handle,id));};
export const forgetRoot=async(id:string)=>{if(!isAgentHandle(id))await access('readwrite',s=>s.delete(id));};
