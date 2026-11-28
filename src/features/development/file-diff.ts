import {readZipEntry,record,type Change} from './archive';
import {mapDeliveryPath,normalizeMapping,deliveryPath} from './path-mapping';
import {excludedPath} from './workspace-policy';
import type {DeliverySource} from './delivery-import';
import {previewLimit,readWorkspaceFile,WorkspaceFileMissing,type FilePreview} from './workspace-explorer';
import type {DirectoryHandle} from './workspace-binding';

export type DiffContent = {kind:'text';text:string;sha256:string;size:number}|{kind:'binary'|'large';size:number;sha256?:string}|{kind:'absent';reason:string}|{kind:'unavailable';reason:string};
export async function readIncoming(source:DeliverySource,change:Change,prefix:string,strip:number,rules:readonly string[]):Promise<DiffContent>{
 if(!change.after)return {kind:'absent',reason:'No incluido en la entrega; se conserva.'};
 const path=deliveryPath(change.path);if(excludedPath(path,rules))throw new Error('Ruta protegida o excluida.');
 if(change.after.size>previewLimit)return {kind:'large',size:change.after.size};
 const mapping=normalizeMapping({prefix,strip});const map=(p:string)=>mapDeliveryPath(p,mapping);let bytes:ArrayBuffer;
 if(source.kind==='zip')bytes=await readZipEntry(source.file,path,rules,map,previewLimit);
 else{
  const matches=source.files.filter(f=>!excludedPath(deliveryPath(f.path),rules)&&map(f.path)===path);
  if(matches.length!==1)throw new Error('Origen de archivo ambiguo o ausente. Vuelve a analizar.');
  if(matches[0].file.size>previewLimit)return {kind:'large',size:matches[0].file.size};
  bytes=await matches[0].file.arrayBuffer();
 }
 if(bytes.byteLength>previewLimit)throw new Error('Archivo demasiado grande para comparar.');
 const meta=await record(path,bytes);if(meta.sha256!==change.after.sha256||meta.size!==change.after.size)throw new Error('El contenido de la entrega cambió. Vuelve a analizar.');
 try{const text=new TextDecoder('utf-8',{fatal:true,ignoreBOM:true}).decode(bytes);if(/[\x00-\x08\x0b\x0c\x0e-\x1f]/.test(text))return {...meta,kind:'binary'};return {...meta,kind:'text',text};}catch{return {...meta,kind:'binary'};}
}
export async function readLocal(root:DirectoryHandle|undefined,change:Change,rules:readonly string[]):Promise<DiffContent>{
 if(!root)return {kind:'unavailable',reason:'Vincula y autoriza la carpeta original para comparar su contenido.'};
 try{const p:FilePreview=await readWorkspaceFile(root,change.path,rules);if(p.kind==='text'&&p.sha256!==undefined&&p.text!==undefined)return {kind:'text',text:p.text,sha256:p.sha256,size:p.size};return {kind:p.kind==='large'?'large':'binary',size:p.size,sha256:p.sha256};}catch(e){if(e instanceof WorkspaceFileMissing)return {kind:'absent',reason:'La ruta no existe actualmente en la carpeta local.'};throw e;}
}
export function localStatus(change:Change,local:DiffContent):string{
 if(local.kind==='unavailable')return 'Estado local desconocido';
 if(local.kind==='absent')return change.before?'Archivo de referencia ausente localmente':'Ruta nueva confirmada localmente';
 if(!change.before)return 'La ruta nueva ya existe localmente: posible conflicto';
 if(!local.sha256)return 'Integridad local no comprobada';
 return local.sha256===change.before.sha256?'Coincide con la referencia':'Cambio local respecto a la referencia: revisar antes de reemplazar';
}
export type SourceLine={number:number;text:string;eol:'LF'|'CRLF'|'CR'|'EOF'};
export type DiffRow={kind:'same'|'add'|'remove'|'replace';before?:SourceLine;after?:SourceLine};
export function sourceLines(text:string):SourceLine[]{
 const out:SourceLine[]=[];const re=/([^\r\n]*)(\r\n|\r|\n|$)/g;let m:RegExpExecArray|null;
 while((m=re.exec(text))&&m[0].length){out.push({number:out.length+1,text:m[1],eol:m[2]==='\r\n'?'CRLF':m[2]==='\r'?'CR':m[2]==='\n'?'LF':'EOF'});if(out.length>10000)throw new Error('Más de 10.000 líneas; comparación visual no disponible.');}return out;
}
const equal=(a:SourceLine,b:SourceLine)=>a.text===b.text&&a.eol===b.eol;
/** Bounded LCS; pair removals/additions for aligned split view. */
export function diffFiles(before:string,after:string){
 const a=sourceLines(before),b=sourceLines(after),rows:DiffRow[]=[];let start=0,end=0;
 while(start<a.length&&start<b.length&&equal(a[start],b[start])){rows.push({kind:'same',before:a[start],after:b[start]});start++;}
 while(end<a.length-start&&end<b.length-start&&equal(a[a.length-1-end],b[b.length-1-end]))end++;
 const x=a.slice(start,a.length-end),y=b.slice(start,b.length-end),width=y.length+1,approximate=(x.length+1)*width>1000000;let i=0,j=0;let removed:SourceLine[]=[],added:SourceLine[]=[];let additions=0,deletions=0;
 function flush(){additions+=added.length;deletions+=removed.length;for(let k=0;k<Math.max(removed.length,added.length);k++)rows.push({kind:removed[k]&&added[k]?'replace':removed[k]?'remove':'add',before:removed[k],after:added[k]});removed=[];added=[];}
 if(!approximate){const dp=new Uint32Array((x.length+1)*width);for(let m=x.length-1;m>=0;m--)for(let n=y.length-1;n>=0;n--)dp[m*width+n]=equal(x[m],y[n])?1+dp[(m+1)*width+n+1]:Math.max(dp[(m+1)*width+n],dp[m*width+n+1]);while(i<x.length&&j<y.length){if(equal(x[i],y[j])){flush();rows.push({kind:'same',before:x[i++],after:y[j++]});}else if(dp[(i+1)*width+j]>=dp[i*width+j+1])removed.push(x[i++]);else added.push(y[j++]);}}
 while(i<x.length)removed.push(x[i++]);while(j<y.length)added.push(y[j++]);flush();
 for(let k=end;k>0;k--)rows.push({kind:'same',before:a[a.length-k],after:b[b.length-k]});return {rows,additions,deletions,approximate};
}
