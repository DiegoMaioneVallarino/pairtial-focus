import { compare, record, safePath, scanZip, type Change, type FileRecord } from './archive';
import { defaultExclusions, excludedPath, validateInventory, workspaceLimits } from './workspace-policy';

export interface DeliveryFile { path: string; file: File }
export type DeliverySource = { kind:'zip'; name:string; file:File } | {kind:'files'|'folder'; name:string; files:DeliveryFile[]};
export interface DeliveryPreview { files:FileRecord[]; changes:Change[]; excluded:string[]; totalBytes:number }
const maxEntries=10000;
/** Never interpret executable content; all paths are relative to the project root. */
export function deliveryPath(path:string):string {
 safePath(path);
 if(path.length>1024||path.split('/').some(p=>p.length>255||/[<>"|?*]/.test(p)||/[. ]$/.test(p)||/^(con|prn|aux|nul|com[1-9¹²³]|lpt[1-9¹²³])(?:\.|$)/i.test(p)))throw new Error(`Ruta incompatible con Windows: ${path}`);
 return path;
}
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
/** Reject file/directory collisions, including on case-insensitive workspaces. */
export function validateDeliveryPaths(files:readonly FileRecord[],baseline:readonly FileRecord[]=[]){
 const seen=new Map<string,string>();
 const directories=new Map<string,string>();
 for(const f of [...baseline,...files]){
  const path=deliveryPath(f.path), key=path.toLowerCase(), other=seen.get(key);
  if(other&&other!==path)throw new Error(`Colisión de mayúsculas: ${other} / ${path}`);
  if(directories.has(key))throw new Error(`Conflicto archivo/carpeta: ${path}`);
  seen.set(key,path);
  const parts=path.split('/');for(let i=1;i<parts.length;i++){const dir=parts.slice(0,i).join('/'),dk=dir.toLowerCase();if(seen.has(dk))throw new Error(`Conflicto archivo/carpeta: ${dir}`);const old=directories.get(dk);if(old&&old!==dir)throw new Error(`Colisión de mayúsculas: ${old} / ${dir}`);directories.set(dk,dir);}
 }
}
export async function analyzeDelivery(source:DeliverySource,baseline:FileRecord[],prefix:string,full:boolean,rules:readonly string[]=defaultExclusions):Promise<DeliveryPreview>{
 const base=prefix.trim().replace(/\/$/,'');if(base)deliveryPath(base);
 if(full&&base)throw new Error('Una entrega completa debe tener como destino la raíz del proyecto.');
 const excluded:string[]=[];let files:FileRecord[]=[];let total=0;
 if(source.kind==='zip'){files=await scanZip(source.file,base,rules,path=>excluded.push(path));}
 else {
  if(source.files.length>maxEntries)throw new Error('Demasiadas entradas en la entrega.');
  const seen=new Set<string>();
  for(const entry of source.files){const relative=deliveryPath(entry.path);const path=deliveryPath(base?`${base}/${relative}`:relative);if(excludedPath(path,rules)){excluded.push(path);continue;}const key=path.toLowerCase();if(seen.has(key))throw new Error(`Ruta duplicada: ${path}`);seen.add(key);total+=entry.file.size;if(files.length>=workspaceLimits.files||entry.file.size>workspaceLimits.fileBytes||total>workspaceLimits.totalBytes)throw new Error('Límite de entrega excedido.');files.push(await record(path,await entry.file.arrayBuffer()));}
 }
 if(!files.length)throw new Error('La entrega no contiene archivos admitidos.');
 validateInventory(files);validateDeliveryPaths(files,baseline);files.sort((a,b)=>a.path.localeCompare(b.path));
 return {files,changes:compare(baseline,files,full),excluded,totalBytes:files.reduce((sum,f)=>sum+f.size,0)};
}
