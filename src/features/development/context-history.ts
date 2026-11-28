import { contextDocuments, contextWithinLimit, type ContextKey, type ContextTexts } from './context-setup';

export type RevisionSource = 'initial' | 'edit' | 'import' | 'restore' | 'legacy';
export interface DocumentRevision { id: string; document: ContextKey; content: string; createdAt: string | null; source: RevisionSource; note: string; restoredFrom?: string }
export type ContextHistory = Partial<Record<ContextKey, DocumentRevision[]>>;
export interface RevisionInput { source: RevisionSource; note?: string; restoredFrom?: string }
export const HISTORY_LIMIT = 1024 * 1024;
export function appendContextHistory(before: ContextTexts, after: ContextTexts, history: ContextHistory = {}, input?: RevisionInput, now = new Date().toISOString()): ContextHistory {
  let result = history;
  for (const {key} of contextDocuments) {
    if (before[key] === after[key]) continue;
    if (!contextWithinLimit(after[key])) throw new Error('El documento supera 256 KB.');
    const existing = history[key] ?? [];
    const revisions = [...existing];
    if (before[key] && revisions[revisions.length - 1]?.content !== before[key]) revisions.push({ id: crypto.randomUUID(), document:key, content:before[key], createdAt:null, source:'legacy', note:'Contenido anterior recuperado; fecha original desconocida' });
    if (input?.source === 'restore' && !revisions.some(r=>r.id===input.restoredFrom && r.content===after[key])) throw new Error('Revisión de origen no válida.');
    revisions.push({ id:crypto.randomUUID(), document:key, content:after[key], createdAt:now, source:input?.source ?? (before[key] || revisions.length ? 'edit' : 'initial'), note:input?.note?.trim().slice(0,300) ?? '', ...(input?.restoredFrom ? {restoredFrom:input.restoredFrom} : {}) });
    result = {...result, [key]:revisions};
  }
  if (result!==history && new TextEncoder().encode(JSON.stringify(result)).length>HISTORY_LIMIT) throw new Error('Historial de contexto superior a 1 MiB. Exporta tus documentos; no se ha descartado ninguna revisión. El almacenamiento ampliado está pendiente.');
  return result;
}
export type DiffLine = { kind:'same'|'add'|'remove'; text:string; before?:number; after?:number };
/** LCS for bounded documents, prefix/suffix fallback for very large diffs. */
export function diffContext(before: string, after: string): { lines:DiffLine[]; approximate:boolean } {
  const a=before ? before.split(/\r?\n/) : [], b=after ? after.split(/\r?\n/) : [];
  const lines:DiffLine[]=[];
  let start=0, end=0;
  while(start<a.length&&start<b.length&&a[start]===b[start]) {lines.push({kind:'same',text:a[start],before:start+1,after:start+1});start++;}
  while(end<a.length-start&&end<b.length-start&&a[a.length-1-end]===b[b.length-1-end]) end++;
  const x=a.slice(start,a.length-end), y=b.slice(start,b.length-end);
  const approximate=(x.length+1)*(y.length+1)>1000000;
  let i=0,j=0;
  if(!approximate){
    const width=y.length+1, dp=new Uint32Array((x.length+1)*width);
    for(let m=x.length-1;m>=0;m--)for(let n=y.length-1;n>=0;n--)dp[m*width+n]=x[m]===y[n]?1+dp[(m+1)*width+n+1]:Math.max(dp[(m+1)*width+n],dp[m*width+n+1]);
    while(i<x.length&&j<y.length){if(x[i]===y[j]){lines.push({kind:'same',text:x[i],before:start+i+1,after:start+j+1});i++;j++;}else if(dp[(i+1)*width+j]>=dp[i*width+j+1]){lines.push({kind:'remove',text:x[i],before:start+i+1});i++;}else{lines.push({kind:'add',text:y[j],after:start+j+1});j++;}}
  }
  while(i<x.length){lines.push({kind:'remove',text:x[i],before:start+i+1});i++;}
  while(j<y.length){lines.push({kind:'add',text:y[j],after:start+j+1});j++;}
  for(let k=end;k>0;k--)lines.push({kind:'same',text:a[a.length-k],before:a.length-k+1,after:b.length-k+1});
  return {lines,approximate};
}
