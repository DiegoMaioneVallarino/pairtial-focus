import { compare, record, scanZip, inspectZipPaths, type Change, type FileRecord, type CaptureFile, type ZipScanOptions } from './archive';
import { defaultExclusions, excludedPath, validateInventory, workspaceLimits } from './workspace-policy';

import { deliveryPath, validateDeliveryPaths, mapDeliveryPath, normalizeMapping, validateWrapper } from './path-mapping';
export { deliveryPath, validateDeliveryPaths } from './path-mapping';
export interface DeliveryFile { path: string; file: File }
export type DeliverySource = { kind:'zip'; name:string; file:File } | {kind:'files'|'folder'; name:string; files:DeliveryFile[]};
export interface DeliveryPreview { files:FileRecord[]; changes:Change[]; excluded:string[]; totalBytes:number }
const maxEntries=10000;
function archiveKind(name:string){return /\.zip$/i.test(name)?'zip':/\.(rar|7z|tar|gz|tgz|bz2|xz)$/i.test(name)?'unsupported':null;}
export function fromFiles(files:File[],folder=false):DeliverySource {
 if(!files.length)throw new Error('No se seleccionaron archivos.');
 if(files.length>maxEntries)throw new Error('Demasiadas entradas en la entrega.');
 if(folder){const roots=new Set(files.map(f=>f.webkitRelativePath.split('/')[0]));if(roots.size!==1||!files.every(f=>f.webkitRelativePath.includes('/')))throw new Error('Selecciona una sola carpeta.');const root=[...roots][0];return {kind:'folder',name:root,files:files.map(file=>({file,path:deliveryPath(file.webkitRelativePath.slice(root.length+1))}))};}
 if(files.length===1&&archiveKind(files[0].name)==='zip')return {kind:'zip',name:files[0].name,file:files[0]};
 if(files.some(f=>archiveKind(f.name)))throw new Error('Importa un ZIP por separado. Para RAR, 7z u otros formatos, extrae primero la carpeta y selecciónala.');
 return {kind:'files',name:files.length===1?files[0].name:`${files.length} archivos`,files:files.map(file=>({file,path:deliveryPath(file.name)}))};
}
// Chromium's directory-drop API. Capture entries synchronously during the drop event.
export interface DropEntry { name:string; isDirectory:boolean; isFile:boolean; file?:(ok:(file:File)=>void,fail:(e:unknown)=>void)=>void; createReader?:()=>{readEntries:(ok:(entries:DropEntry[])=>void,fail:(e:unknown)=>void)=>void} }
export async function fromEntries(entries:DropEntry[]):Promise<DeliverySource>{
 if(!entries.length)throw new Error('La entrega está vacía.');
 if(entries.length>maxEntries)throw new Error('Demasiadas entradas en la entrega.');
 if(entries.every(e=>e.isFile&&!e.isDirectory)){const files=await Promise.all(entries.map(readEntry));return fromFiles(files);}
 const files:DeliveryFile[]=[];let visited=0;
 const singleFolder=entries.length===1&&entries[0].isDirectory;
 async function walk(entry:DropEntry,parent:string,depth:number,omitName=false):Promise<void>{
  if(++visited>maxEntries||depth>64)throw new Error('Límite de entradas o profundidad excedido.');
  const path=omitName?parent:deliveryPath(parent?`${parent}/${entry.name}`:entry.name);
  if(entry.isDirectory){if(!entry.createReader)throw new Error('No se puede leer la carpeta arrastrada.');const reader=entry.createReader();while(true){const batch=await new Promise<DropEntry[]>((ok,fail)=>reader.readEntries(ok,fail));if(!batch.length)break;for(const child of batch)await walk(child,path,depth+1);}return;}
  if(!entry.isFile)throw new Error('Entrada no admitida.');files.push({path,file:await readEntry(entry)});
 }
 for(const entry of entries)await walk(entry,'',0,singleFolder);
 if(!files.length)throw new Error('La carpeta no contiene archivos importables.');
 return {kind:'folder',name:singleFolder?entries[0].name:`${entries.length} elementos`,files};
}
function readEntry(entry:DropEntry):Promise<File>{return new Promise((ok,fail)=>{if(!entry.file){fail(new Error('No se puede leer la entrada arrastrada.'));return;}entry.file(ok,fail);});}
export async function inspectDeliveryPaths(source:DeliverySource,options?:ZipScanOptions):Promise<string[]> {
 const paths=source.kind==='zip'?await inspectZipPaths(source.file,options):source.files.map(f=>f.path);
 return paths.map(deliveryPath);
}
export async function analyzeDelivery(source:DeliverySource,baseline:FileRecord[],prefix:string,full:boolean,rules:readonly string[]=defaultExclusions,strip=0,capture?:CaptureFile,options?:ZipScanOptions):Promise<DeliveryPreview>{
 options?.signal?.throwIfAborted();const mapping=normalizeMapping({prefix,strip});const base=mapping.prefix;
 if(full&&base)throw new Error('Una entrega completa debe tener como destino la raíz del proyecto.');
 if(strip)validateWrapper((await inspectDeliveryPaths(source,options)).filter(p=>!excludedPath(p,rules)),mapping);
 const excluded:string[]=[];let files:FileRecord[]=[];let total=0;
 if(source.kind==='zip'){files=await scanZip(source.file,base,rules,path=>excluded.push(path),path=>mapDeliveryPath(path,mapping),capture,options);}
 else {
  if(source.files.length>maxEntries)throw new Error('Demasiadas entradas en la entrega.');
  const seen=new Set<string>();
  let done=0;options?.onProgress?.(0,source.files.length);
  for(const entry of source.files){options?.signal?.throwIfAborted();const relative=deliveryPath(entry.path);let path:string;if(excludedPath(relative,rules)){try{path=mapDeliveryPath(relative,mapping);}catch{path=relative;}excluded.push(path);continue;}path=mapDeliveryPath(relative,mapping);if(excludedPath(path,rules)){excluded.push(path);continue;}const key=path.toLowerCase();if(seen.has(key))throw new Error(`Ruta duplicada: ${path}`);seen.add(key);total+=entry.file.size;if(files.length>=workspaceLimits.files||entry.file.size>workspaceLimits.fileBytes||total>workspaceLimits.totalBytes)throw new Error('Límite de entrega excedido.');const bytes=await entry.file.arrayBuffer();if(bytes.byteLength!==entry.file.size)throw new Error("El archivo cambió durante la lectura.");const meta=await record(path,bytes);files.push(meta);capture?.(meta,bytes);options?.onProgress?.(++done,source.files.length);}
 }
 options?.signal?.throwIfAborted();if(!files.length)throw new Error('La entrega no contiene archivos admitidos.');
 validateInventory(files);validateDeliveryPaths(files,baseline);files.sort((a,b)=>a.path.localeCompare(b.path));
 return {files,changes:compare(baseline,files,full),excluded,totalBytes:files.reduce((sum,f)=>sum+f.size,0)};
}
