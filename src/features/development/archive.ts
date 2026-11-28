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
export function scanZip(file:File,prefix:string,rules:readonly string[]=defaultExclusions,onExcluded?:(path:string)=>void,mapPath?:(path:string)=>string,capture?:CaptureFile):Promise<FileRecord[]> {
  return scanZipInternal(file,prefix,rules,onExcluded,mapPath,undefined,undefined,capture);
}
/** Inspect central directory names only. Payload/CRC checks still required at analysis. */
export async function inspectZipPaths(file:File):Promise<string[]> {
  const paths:string[]=[];
  await scanZipInternal(file,'',[],undefined,undefined,paths);
  return paths;
}
/** Read one already analysed entry; other entries are checked structurally but not inflated. */
export async function readZipEntry(file:File,path:string,rules:readonly string[],mapPath:(path:string)=>string,maxBytes:number):Promise<ArrayBuffer>{
  let data:ArrayBuffer|undefined;
  await scanZipInternal(file,'',rules,undefined,mapPath,undefined,{path,maxBytes,receive:bytes=>{data=bytes;}});
  if(!data)throw new Error('Archivo no encontrado en la entrega.');
  return data;
}
async function scanZipInternal(file: File, prefix: string, rules:readonly string[], onExcluded?:(path:string)=>void,mapPath?:(path:string)=>string, inspectPaths?:string[], selection?:{path:string;maxBytes:number;receive:(bytes:ArrayBuffer)=>void},capture?:CaptureFile): Promise<FileRecord[]> {
  if (file.size < 22) throw new Error('ZIP inválido.');
  if (file.size > 100 * 1024 * 1024) throw new Error('ZIP superior a 100 MB.');
  const buffer = await file.arrayBuffer(); const v = new DataView(buffer); const u = new Uint8Array(buffer);
  let end = buffer.byteLength - 22;
  while (end >= Math.max(0,buffer.byteLength-65557) && (v.getUint32(end,true)!==0x06054b50 || end+22+v.getUint16(end+20,true)!==buffer.byteLength)) end--;
  if (end < Math.max(0,buffer.byteLength-65557)) throw new Error('ZIP inválido.');
  const count = v.getUint16(end+10,true); let pos = v.getUint32(end+16,true); const centralEnd=pos+v.getUint32(end+12,true); if(centralEnd!==end || v.getUint16(end+8,true)!==count) throw new Error('Directorio ZIP inválido.'); const result: FileRecord[]=[]; const seen = new Set<string>(); let total=0;
  if (v.getUint16(end+4,true) || v.getUint16(end+6,true) || count===65535 || count>10000) throw new Error('ZIP multipartes, ZIP64 o demasiado grande.');
  const base = prefix.trim().replace(/\/$/,''); if(base) safePath(base);
  for(let i=0;i<count;i++) {
    if(pos+46>centralEnd||v.getUint32(pos,true)!==0x02014b50) throw new Error('Directorio ZIP inválido.');
    const expectedCrc=v.getUint32(pos+16,true), host=v.getUint8(pos+5), mode=v.getUint32(pos+38,true)>>>16;
    const flags=v.getUint16(pos+8,true), method=v.getUint16(pos+10,true), compressed=v.getUint32(pos+20,true), size=v.getUint32(pos+24,true), n=v.getUint16(pos+28,true), extra=v.getUint16(pos+30,true), comment=v.getUint16(pos+32,true), offset=v.getUint32(pos+42,true);
    if(pos+46+n+extra+comment>centralEnd) throw new Error('Directorio ZIP truncado.');
    const raw=new TextDecoder('utf-8',{fatal:true}).decode(u.slice(pos+46,pos+46+n)); pos+=46+n+extra+comment;
    if(host===3&&(mode&0xf000)===0xa000)throw new Error('ZIP contiene un enlace simbólico.');
    if(raw.endsWith('/')) {safePath(raw.slice(0,-1));continue;}
    const original=safePath(raw);
    if(inspectPaths){inspectPaths.push(original);continue;}
    const sourceExcluded=excludedPath(original,rules);
    let path:string;
    if(sourceExcluded){try{path=safePath(mapPath?mapPath(original):base?`${base}/${original}`:original);}catch{path=original;}onExcluded?.(path);continue;}
    path=safePath(mapPath?mapPath(original):base?`${base}/${original}`:original);
    if(excludedPath(path,rules)) {onExcluded?.(path);continue;}
    if(seen.has(path.toLowerCase())) throw new Error(`Ruta duplicada: ${path}`); seen.add(path.toLowerCase());
    total+=size; if(seen.size>workspaceLimits.files || total>200*1024*1024 || size>50*1024*1024 || flags&1) throw new Error('ZIP cifrado o límite de expansión excedido.');
    if(offset+30>centralEnd||offset>=v.getUint32(end+16,true)||v.getUint32(offset,true)!==0x04034b50) throw new Error('Cabecera ZIP inválida.');
    const localNameLength=v.getUint16(offset+26,true), start=offset+30+localNameLength+v.getUint16(offset+28,true);
    if(v.getUint16(offset+6,true)!==flags||v.getUint16(offset+8,true)!==method||new TextDecoder('utf-8',{fatal:true}).decode(u.slice(offset+30,offset+30+localNameLength))!==raw)throw new Error('Cabeceras ZIP incompatibles.'); if(start+compressed>v.getUint32(end+16,true)) throw new Error('ZIP truncado.');
    if(selection && path!==selection.path) continue;
    if(selection && size>selection.maxBytes)throw new Error('Archivo demasiado grande para comparar.');
    let bytes: ArrayBuffer;
    if(method===0) bytes=buffer.slice(start,start+compressed);
    else if(method===8) {
      const reader=new Blob([buffer.slice(start,start+compressed)]).stream().pipeThrough(new DecompressionStream('deflate-raw')).getReader();
      const out=new Uint8Array(size); let written=0;
      try { while(true){const part=await reader.read(); if(part.done) break; if(written+part.value.length>size) throw new Error('Tamaño ZIP inconsistente.'); out.set(part.value,written); written+=part.value.length;} } finally { await reader.cancel(); }
      if(written!==size) throw new Error('Tamaño ZIP inconsistente.'); bytes=out.buffer;
    } else throw new Error('Compresión ZIP no admitida.');
    if(bytes.byteLength!==size) throw new Error('Tamaño ZIP inconsistente.'); if(crc32(new Uint8Array(bytes))!==expectedCrc)throw new Error(`CRC ZIP incorrecto: ${path}`); const meta=await record(path,bytes);result.push(meta);capture?.(meta,bytes); selection?.receive(bytes);
  }
  if(pos!==centralEnd)throw new Error('Directorio ZIP inconsistente.');
  if(inspectPaths)return [];
  if(!result.length) throw new Error('ZIP sin archivos admitidos.'); validateInventory(result); return result.sort((a,b)=>a.path.localeCompare(b.path));
}
export function compare(before: FileRecord[], after: FileRecord[], full: boolean): Change[] {
  const old=new Map(before.map(f=>[f.path,f])); const next=new Map(after.map(f=>[f.path,f]));
  return [...after.map(f=>{const b=old.get(f.path); return {path:f.path,kind: !b?'added':b.sha256===f.sha256?'unchanged':'modified',before:b,after:f} as Change;}), ...(full?before.filter(f=>!next.has(f.path)).map(f=>({path:f.path,kind:'missing' as const,before:f})):[])];
}
