import {validatePortablePath,validatePortableInventory} from './portable-path';
import { excludedPath, defaultExclusions, validateInventory, workspaceLimits } from './workspace-policy';
export interface FileRecord { path: string; size: number; sha256: string }
export type CaptureFile = (meta:FileRecord,bytes:ArrayBuffer)=>void;
export type Change = { path: string; kind: 'added' | 'modified' | 'unchanged' | 'missing'; before?: FileRecord; after?: FileRecord };
export function safePath(path: string) {
  if (!path || /[\\:\x00-\x1f]/.test(path) || path.startsWith('/') || path.split('/').some(p => !p || p === '.' || p === '..')) throw new Error(`Ruta no válida: ${path}`);
  return path;
}
export async function record(path: string, bytes: ArrayBuffer): Promise<FileRecord> {
  const hash = await crypto.subtle.digest('SHA-256', bytes);
  return { path: safePath(path), size: bytes.byteLength, sha256: Array.from(new Uint8Array(hash), b => b.toString(16).padStart(2,'0')).join('') };
}
export async function scanFolder(files: File[], rules:readonly string[]=defaultExclusions): Promise<FileRecord[]> {
  const result: FileRecord[] = []; let total=0;
  const roots=new Set(files.map(f=>f.webkitRelativePath.split('/')[0]));
  if(roots.size!==1)throw new Error('Selecciona una sola carpeta raíz.');
  for (const file of files) {
    const path = safePath(file.webkitRelativePath.split('/').slice(1).join('/'));
    if (!excludedPath(path,rules)) {total+=file.size;if(result.length>=workspaceLimits.files||file.size>workspaceLimits.fileBytes||total>workspaceLimits.totalBytes)throw new Error('Límite de inventario excedido; configura exclusiones.');result.push(await record(path, await file.arrayBuffer()));}
  }
  validateInventory(result);
  return result.sort((a,b)=>a.path.localeCompare(b.path));
}
const crcTable=Uint32Array.from({length:256},(_,n)=>{let c=n;for(let i=0;i<8;i++)c=(c>>>1)^((c&1)?0xedb88320:0);return c>>>0;});
function crc32(bytes:Uint8Array){let c=0xffffffff;for(const b of bytes)c=(c>>>8)^crcTable[(c^b)&255];return (c^0xffffffff)>>>0;}
export interface ZipScanOptions { signal?:AbortSignal; onProgress?:(done:number,total:number)=>void }
const checkAbort=(options?:ZipScanOptions)=>options?.signal?.throwIfAborted();
// Read bounded ranges rather than allocating the entire archive in the renderer.
async function zipRange(file:Blob,start:number,length:number,options?:ZipScanOptions){
 checkAbort(options);if(start<0||length<0||start+length>file.size)throw Error('ZIP truncado.');
 const bytes=await file.slice(start,start+length).arrayBuffer();checkAbort(options);if(bytes.byteLength!==length)throw Error('ZIP truncado.');return bytes;
}
export function scanZip(file:File,prefix:string,rules:readonly string[]=defaultExclusions,onExcluded?:(path:string)=>void,mapPath?:(path:string)=>string,capture?:CaptureFile,options?:ZipScanOptions):Promise<FileRecord[]> {
 return scanZipInternal(file,prefix,rules,onExcluded,mapPath,undefined,undefined,capture,options);
}
export async function inspectZipPaths(file:File,options?:ZipScanOptions):Promise<string[]> {
 const paths:string[]=[];await scanZipInternal(file,'',[],undefined,undefined,paths,undefined,undefined,options);return paths;
}
export async function readZipEntry(file:File,path:string,rules:readonly string[],mapPath:(path:string)=>string,maxBytes:number):Promise<ArrayBuffer>{
 let data:ArrayBuffer|undefined;await scanZipInternal(file,'',rules,undefined,mapPath,undefined,{path,maxBytes,receive:bytes=>{data=bytes;}});
 if(!data)throw Error('Archivo no encontrado en la entrega.');return data;
}
async function scanZipInternal(file:File,prefix:string,rules:readonly string[],onExcluded?:(path:string)=>void,mapPath?:(path:string)=>string,inspectPaths?:string[],selection?:{path:string;maxBytes:number;receive:(bytes:ArrayBuffer)=>void},capture?:CaptureFile,options?:ZipScanOptions):Promise<FileRecord[]> {
 if(file.size<22)throw Error('ZIP inválido.');if(file.size>100*1024*1024)throw Error('ZIP superior a 100 MB.');
 const tailStart=Math.max(0,file.size-65557),tail=new DataView(await zipRange(file,tailStart,file.size-tailStart,options));let e=tail.byteLength-22;
 while(e>=0&&(tail.getUint32(e,true)!==0x06054b50||e+22+tail.getUint16(e+20,true)!==tail.byteLength))e--;
 if(e<0)throw Error('ZIP inválido.');const end=tailStart+e,count=tail.getUint16(e+10,true),centralStart=tail.getUint32(e+16,true),centralSize=tail.getUint32(e+12,true);
 if(tail.getUint16(e+4,true)||tail.getUint16(e+6,true)||count===65535||count>10000||centralSize>16*1024*1024)throw Error('ZIP multipartes, ZIP64 o demasiado grande.');
 if(centralStart+centralSize!==end||tail.getUint16(e+8,true)!==count)throw Error('Directorio ZIP inválido.');
 const central=await zipRange(file,centralStart,centralSize,options),v=new DataView(central),u=new Uint8Array(central),decode=(b:Uint8Array)=>new TextDecoder('utf-8',{fatal:true}).decode(b);
 const entries:{raw:string;original:string;directory:boolean;method:number;size:number;compressed:number;start:number;offset:number;end:number;crc:number}[]=[];
 const names=new Map<string,{path:string;directory:boolean}>();let pos=0;
 // Validate all central and local headers, even for entries later excluded from import.
 for(let i=0;i<count;i++){
  checkAbort(options);if(pos+46>centralSize||v.getUint32(pos,true)!==0x02014b50)throw Error('Directorio ZIP inválido.');
  const host=v.getUint8(pos+5),mode=v.getUint32(pos+38,true)>>>16,flags=v.getUint16(pos+8,true),method=v.getUint16(pos+10,true),crc=v.getUint32(pos+16,true),compressed=v.getUint32(pos+20,true),size=v.getUint32(pos+24,true),n=v.getUint16(pos+28,true),extra=v.getUint16(pos+30,true),comment=v.getUint16(pos+32,true),offset=v.getUint32(pos+42,true);
  if(pos+46+n+extra+comment>centralSize||v.getUint16(pos+34,true))throw Error('Directorio ZIP truncado o multipartes.');
  const raw=decode(u.slice(pos+46,pos+46+n));pos+=46+n+extra+comment;
  if(host===3&&![0,0x8000,0x4000].includes(mode&0xf000))throw Error('ZIP contiene un enlace simbólico o archivo especial.');
  if(flags&~0x080e||![0,8].includes(method)||compressed===0xffffffff||size===0xffffffff||offset===0xffffffff)throw Error('ZIP cifrado, ZIP64 o compresión no admitida.');
  const directory=raw.endsWith('/'),original=safePath(directory?raw.slice(0,-1):raw);validatePortablePath(original);
  if(directory&&size!==0||method===0&&compressed!==size)throw Error('Tamaño ZIP inconsistente.');
  const key=original.toLowerCase();if(names.has(key))throw Error(`Ruta duplicada: ${original}`);names.set(key,{path:original,directory});
  if(offset+30>centralStart)throw Error('Cabecera ZIP inválida.');const local=new DataView(await zipRange(file,offset,30,options));
  if(local.getUint32(0,true)!==0x04034b50||local.getUint16(6,true)!==flags||local.getUint16(8,true)!==method)throw Error('Cabeceras ZIP incompatibles.');
  const localN=local.getUint16(26,true),localExtra=local.getUint16(28,true),start=offset+30+localN+localExtra;
  if(start+compressed>centralStart||decode(new Uint8Array(await zipRange(file,offset+30,localN,options)))!==raw)throw Error('Cabeceras ZIP incompatibles o ZIP truncado.');
  let finish=start+compressed;
  if(flags&8){const available=centralStart-finish;if(available<12)throw Error('Descriptor ZIP truncado.');const desc=new DataView(await zipRange(file,finish,Math.min(16,available),options));const valid=(at:number)=>desc.byteLength>=at+12&&desc.getUint32(at,true)===crc&&desc.getUint32(at+4,true)===compressed&&desc.getUint32(at+8,true)===size;const signed=desc.getUint32(0,true)===0x08074b50&&valid(4);if(!signed&&!valid(0))throw Error('Descriptor ZIP incompatible.');finish+=signed?16:12;}
  else if(local.getUint32(14,true)!==crc||local.getUint32(18,true)!==compressed||local.getUint32(22,true)!==size)throw Error('Cabeceras ZIP incompatibles.');
  entries.push({raw,original,directory,method,size,compressed,start,offset,end:finish,crc});
 }
 if(pos!==centralSize)throw Error('Directorio ZIP inconsistente.');
 const intervals=[...entries].sort((a,b)=>a.offset-b.offset);for(let i=1;i<intervals.length;i++)if(intervals[i].offset<intervals[i-1].end)throw Error('Entradas ZIP solapadas.');
 const dirs=new Map<string,string>();for(const {original,directory} of entries){const segments=original.split('/');for(let i=1;i<=segments.length-(directory?0:1);i++){const dir=segments.slice(0,i).join('/'),key=dir.toLowerCase(),existing=names.get(key);if(existing&&(!existing.directory||existing.path!==dir))throw Error(`Conflicto archivo/carpeta: ${dir}`);if(dirs.has(key)&&dirs.get(key)!==dir)throw Error(`Colisión de mayúsculas: ${dir}`);dirs.set(key,dir);}}
 if(inspectPaths){for(const entry of entries)if(!entry.directory)inspectPaths.push(entry.original);return [];}
 const base=prefix.trim().replace(/\/$/,'');if(base)validatePortablePath(base);const result:FileRecord[]=[],seen=new Set<string>();let total=0,done=0;
 // Preflight mapped names and expansion before any payload is inflated.
 const admitted:{entry:typeof entries[number];path:string}[]=[];
 for(const entry of entries){if(entry.directory)continue;const original=entry.original;let path:string;if(excludedPath(original,rules)){try{path=mapPath?mapPath(original):base?`${base}/${original}`:original;validatePortablePath(path);}catch{path=original;}onExcluded?.(path);continue;}
  path=mapPath?mapPath(original):base?`${base}/${original}`:original;validatePortablePath(path);if(excludedPath(path,rules)){onExcluded?.(path);continue;}
  const key=path.toLowerCase();if(seen.has(key))throw Error(`Ruta duplicada: ${path}`);seen.add(key);total+=entry.size;
  if(seen.size>workspaceLimits.files||total>workspaceLimits.totalBytes||entry.size>workspaceLimits.fileBytes)throw Error('Límite de expansión ZIP excedido.');admitted.push({entry,path});
 }
 validatePortableInventory(admitted.map(a=>a.path));options?.onProgress?.(0,admitted.length);
 for(const {entry,path} of admitted){checkAbort(options);if(selection&&path!==selection.path)continue;if(selection&&entry.size>selection.maxBytes)throw Error('Archivo demasiado grande para comparar.');let bytes:ArrayBuffer;
  if(entry.method===0)bytes=await zipRange(file,entry.start,entry.compressed,options);
  else {const reader=file.slice(entry.start,entry.start+entry.compressed).stream().pipeThrough(new DecompressionStream('deflate-raw')).getReader();const out=new Uint8Array(entry.size);let written=0;
   try{while(true){checkAbort(options);const part=await reader.read();if(part.done)break;if(written+part.value.length>entry.size)throw Error('Tamaño ZIP inconsistente.');out.set(part.value,written);written+=part.value.length;}}finally{await reader.cancel();}
   if(written!==entry.size)throw Error('Tamaño ZIP inconsistente.');bytes=out.buffer;
  }
  if(bytes.byteLength!==entry.size)throw Error('Tamaño ZIP inconsistente.');if(crc32(new Uint8Array(bytes))!==entry.crc)throw Error(`CRC ZIP incorrecto: ${path}`);
  const meta=await record(path,bytes);checkAbort(options);result.push(meta);capture?.(meta,bytes);selection?.receive(bytes);options?.onProgress?.(++done,admitted.length);
 }
 checkAbort(options);if(!result.length)throw Error('ZIP sin archivos admitidos.');validateInventory(result);return result.sort((a,b)=>a.path.localeCompare(b.path));
}
export function compare(before: FileRecord[], after: FileRecord[], full: boolean): Change[] {
  const old=new Map(before.map(f=>[f.path,f])); const next=new Map(after.map(f=>[f.path,f]));
  return [...after.map(f=>{const b=old.get(f.path); return {path:f.path,kind: !b?'added':b.sha256===f.sha256?'unchanged':'modified',before:b,after:f} as Change;}), ...(full?before.filter(f=>!next.has(f.path)).map(f=>({path:f.path,kind:'missing' as const,before:f})):[])];
}
