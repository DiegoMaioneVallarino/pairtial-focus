import {safePath,type FileRecord} from './archive';
import {defaultExclusions,excludedPath,hasBaseline,validateInventory} from './workspace-policy';
import {contextWithinLimit} from './context-setup';
import {GENERATED_START,GENERATED_END} from './context-format';
import type {Workspace} from './development.store';

export const ARCH_START='<!-- PAIRTIAL:ARCHITECTURE:BEGIN -->';
export const ARCH_END='<!-- PAIRTIAL:ARCHITECTURE:END -->';
const heading='## Inventario arquitectónico revisado';
const intro='Referencia registrada y aceptada por el usuario; no demuestra responsabilidades ni comportamiento del código.';
const json=(v:unknown)=>JSON.stringify(v).replace(/</g,'\\u003c').replace(/>/g,'\\u003e');
const order=(a:FileRecord,b:FileRecord)=>a.path<b.path?-1:a.path>b.path?1:0;
function normalized(files:readonly FileRecord[]){
 validateInventory(files);
 return files.map(f=>{safePath(f.path);if(!Number.isSafeInteger(f.size)||f.size<0||! /^[a-f0-9]{64}$/.test(f.sha256))throw new Error('Inventario inválido: '+f.path);return {path:f.path,size:f.size,sha256:f.sha256};}).sort(order);
}
function scope(w:Workspace){return {rootName:w.binding?.rootName??null,mode:w.binding?.mode??'legacy',boundAt:w.binding?.boundAt??null,handleId:w.binding?.handleId??null,exclusions:[...(w.binding?.exclusions??defaultExclusions)].sort()};}
type Scope=ReturnType<typeof scope>;
interface Reviewed {scope:Scope;files:FileRecord[]}
function block(data:Reviewed){return `${ARCH_START}\n${heading}\n\n${intro}\n\n\`\`\`jsonl\n${json({schema:1,scope:data.scope})}\n${data.files.map(f=>json([f.path,f.size,f.sha256])).join('\n')}${data.files.length?'\n':''}\`\`\`\n${ARCH_END}`;}
function splitDocument(text:string):{before:string;after:string;reviewed:Reviewed|null}{
 const a=text.indexOf(ARCH_START),b=text.indexOf(ARCH_END);
 if(a<0&&b<0)return {before:text,after:'',reviewed:null};
 if(a<0||b<a||text.indexOf(ARCH_START,a+ARCH_START.length)>=0||text.indexOf(ARCH_END,b+ARCH_END.length)>=0)throw new Error('Bloque de inventario revisado incompleto o duplicado. Corrige el Markdown manualmente.');
 const raw=text.slice(a,b+ARCH_END.length).replace(/\r\n/g,'\n'), lines=raw.split('\n');
 try{
  const meta=JSON.parse(lines[6]); // header after marker, heading, blank, intro, blank, fence
  if(meta.schema!==1||!meta.scope||!Array.isArray(meta.scope.exclusions))throw new Error();
  const files=normalized(lines.slice(7,-2).map(l=>{const f=JSON.parse(l);if(!Array.isArray(f)||f.length!==3)throw new Error();return {path:f[0],size:f[1],sha256:f[2]};}));
  const reviewed:Reviewed={scope:meta.scope,files};
  if(block(reviewed)!==raw)throw new Error();
  return {before:text.slice(0,a),after:text.slice(b+ARCH_END.length),reviewed};
 }catch{throw new Error('Bloque de inventario revisado modificado o inválido. Corrige o retíralo manualmente antes de sincronizar.');}
}
export type InventoryDelta={path:string;state:'added'|'removed'|'modified'|'unchanged';before?:FileRecord;after?:FileRecord};
export function architectureDelta(previous:readonly FileRecord[],current:readonly FileRecord[]):InventoryDelta[]{
 const a=new Map(normalized(previous).map(f=>[f.path,f])),b=new Map(normalized(current).map(f=>[f.path,f]));
 return [...new Set([...a.keys(),...b.keys()])].sort().map(path=>{const before=a.get(path),after=b.get(path);return {path,before,after,state:!before?'added':!after?'removed':before.sha256!==after.sha256||before.size!==after.size?'modified':'unchanged'};});
}
export type ArchitectureReference={path:string;line:number;state:'present'|'missing'|'excluded'|'unknown'};
/** Only explicit inline root-relative path candidates, never infer names from prose or tree examples. */
export function architectureReferences(text:string,files:readonly FileRecord[],rules:readonly string[],known:boolean):ArchitectureReference[]{
 const paths=new Set(files.map(f=>f.path));const dirs=new Set<string>();for(const p of paths){const parts=p.split('/');for(let i=1;i<parts.length;i++)dirs.add(parts.slice(0,i).join('/'));}
 const out:ArchitectureReference[]=[];const seen=new Set<string>();let fence:{char:string;length:number}|null=null;
 // Preserve line positions while ignoring HTML comments.
 const clean=text.replace(/<!--[\s\S]*?(?:-->|$)/g,m=>m.replace(/[^\r\n]/g,' '));
 clean.split(/\r?\n/).forEach((line,i)=>{
  const f=line.match(/^\s*(`{3,}|~{3,})(.*)$/);if(f){if(!fence)fence={char:f[1][0],length:f[1].length};else if(f[1][0]===fence.char&&f[1].length>=fence.length&&!f[2].trim())fence=null;return;}if(fence||/^ {4}|^\t/.test(line))return;
  for(const m of line.matchAll(/(?<!`)`([^`\r\n]+)`(?!`)/g)){
   const raw=m[1];if(!/^[\p{L}\p{N}_.@-]+(?:\/[\p{L}\p{N}_.@ -]+)*\/?$/u.test(raw)||(!raw.includes('/')&&!/^(?:package\.json|tsconfig(?:\.[\w-]+)?\.json|README\.md|(?:vite|webpack)\.config\.[\w]+|Dockerfile|Makefile)$/i.test(raw)))continue;
   const p=raw.replace(/\/$/,'');try{safePath(p);}catch{continue;}if(seen.has(raw))continue;seen.add(raw);
   const present=raw.endsWith('/')?dirs.has(p):paths.has(p)||dirs.has(p);
   out.push({path:raw,line:i+1,state:excludedPath(p,rules)?'excluded':!known?'unknown':present?'present':'missing'});
  }
 });return out;
}
export function architectureReport(w:Workspace){
 let known=hasBaseline(w),current:FileRecord[]=[],error='';const s=scope(w);let parsed:ReturnType<typeof splitDocument>|null=null;
 try{current=normalized(w.baseline);}catch(e){known=false;error=(e as Error).message;}
 try{parsed=splitDocument(w.architecture);}catch(e){error=[error,(e as Error).message].filter(Boolean).join(' · ');}
 const previous=parsed?.reviewed,comparable=!!previous&&json(previous.scope)===json(s)&&known;
 const manual=parsed?parsed.before+'\n'.repeat(w.architecture.slice(parsed.before.length,w.architecture.length-parsed.after.length).split('\n').length-1)+parsed.after:'';
 const references=architectureReferences(manual,current,s.exclusions,known);
 const deltas=comparable?architectureDelta(previous!.files,current):[];
 const summary={added:deltas.filter(d=>d.state==='added').length,removed:deltas.filter(d=>d.state==='removed').length,modified:deltas.filter(d=>d.state==='modified').length,unchanged:deltas.filter(d=>d.state==='unchanged').length,missingReferences:references.filter(r=>r.state==='missing').length};
 return {schema:1,source:'registered-reference' as const,reference:!known?'unavailable':w.referenceNeedsReview?'needs-review':'registered',scannedAt:w.binding?.scannedAt??null,hasReviewedInventory:!!previous,comparable,scopeChanged:!!previous&&known&&!comparable,files:current.length,references,deltas,summary,error};
}
export interface ArchitectureProposal {base:string;referenceKey:string;content:string}
function referenceKey(w:Workspace){return json({scope:scope(w),scannedAt:w.binding?.scannedAt??null,restore:w.lastRestore??null,files:normalized(w.baseline)});}
export function proposeArchitecture(w:Workspace):ArchitectureProposal{
 if(!hasBaseline(w)||w.referenceNeedsReview)throw new Error('Registra y revisa el inventario antes de sincronizar.');
 if(!w.architecture.trim())throw new Error('Prepara primero el documento de arquitectura.');
 if(w.architecture.includes(GENERATED_START)||w.architecture.includes(GENERATED_END))throw new Error('Sección generada de exportación presente. Importa el documento antes de sincronizar.');
 const p=splitDocument(w.architecture),next=block({scope:scope(w),files:normalized(w.baseline)});
 const content=p.reviewed?p.before+next+p.after:w.architecture+(w.architecture.endsWith('\n')?'\n':'\n\n')+next+'\n';
 if(!contextWithinLimit(content))throw new Error('La propuesta supera 256 KiB. Reduce el inventario admitido o divide el documento manualmente.');
 return {base:w.architecture,referenceKey:referenceKey(w),content};
}
export function acceptArchitecture(w:Workspace,proposal:ArchitectureProposal):Workspace{
 const fresh=proposeArchitecture(w);
 if(fresh.base!==proposal.base||fresh.referenceKey!==proposal.referenceKey||fresh.content!==proposal.content)throw new Error('La arquitectura o referencia cambió. Genera una propuesta nueva.');
 return {...w,architecture:fresh.content};
}
