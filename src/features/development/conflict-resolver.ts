import type {Delivery,Workspace} from './development.store';
import {record,type FileRecord} from './archive';
import {validateDeliveryPaths} from './path-mapping';
import {excludedPath,validateInventory} from './workspace-policy';
import {sameInventory,validateManifest,type SnapshotManifest} from './snapshot-storage';
import {matchesDeliverySnapshot,isPendingDelivery} from './version-history';
import {applyLimit} from './safe-apply';
export const mergeLimit=512*1024;
export type Choice={kind:'local'|'incoming'}|{kind:'manual';text:string};
export type ConflictRow={path:string;base?:FileRecord;local?:FileRecord;incoming?:FileRecord;kind:'conflict'|'local-only'|'incoming-only'|'identical'};
export type ResolutionRecord={path:string;choice:'local'|'incoming'|'manual';base?:string;local?:string;incoming?:string;result?:string};
export type ConflictReview={baseline:FileRecord[];binding:Workspace['binding'];delivery:Delivery;inventory:FileRecord[];choices:ReadonlyMap<string,Choice>};
export const equalFile=(a?:FileRecord,b?:FileRecord)=>a?.sha256===b?.sha256&&a?.size===b?.size;
/** Hashes describe the registered reference, not necessarily the AI's actual base. */
export function analyzeConflicts(projectId:string,w:Workspace,d:Delivery,m:SnapshotManifest,current:FileRecord[]):ConflictRow[]{
 if(!isPendingDelivery(d)||w.referenceNeedsReview||!w.binding?.handleId?.startsWith('agent:')||!matchesDeliverySnapshot(d,m,projectId))throw Error('Entrega o referencia no disponible para resolución.');
 validateManifest(m);validateInventory(current);validateDeliveryPaths(current);const rules=w.binding.exclusions;
 const incoming=d.changes.flatMap(c=>c.after?[c.after]:[]);if(!sameInventory(incoming,m.files)||[...current,...m.files].some(f=>excludedPath(f.path,rules)))throw Error('El inventario o snapshot no coincide con las rutas autorizadas.');
 const base=new Map(w.baseline.map(f=>[f.path,f])),local=new Map(current.map(f=>[f.path,f])),next=new Map(m.files.map(f=>[f.path,f]));
 for(const f of m.files){const c=d.changes.find(c=>c.path===f.path);if(!c||!equalFile(c.before,base.get(f.path)))throw Error('Referencia de entrega incompatible: '+f.path);}
 return [...new Set([...base.keys(),...local.keys(),...next.keys()])].sort().flatMap((path):ConflictRow[]=>{
  const b=base.get(path),l=local.get(path),n=next.get(path);
  if(!n)return equalFile(b,l)?[]:[{path,base:b,local:l,kind:'local-only' as const}];
  const kind=equalFile(l,n)?'identical':equalFile(b,l)?'incoming-only':equalFile(b,n)?'local-only':'conflict';
  return [{path,base:b,local:l,incoming:n,kind}];
 });
}
export function decodeMergeText(blob:Blob):Promise<string>{
 return (async()=>{if(blob.size>mergeLimit)throw Error('Archivo demasiado grande para edición manual.');const text=new TextDecoder('utf-8',{fatal:true,ignoreBOM:true}).decode(await blob.arrayBuffer());if(/[\x00-\x08\x0b\x0c\x0e-\x1f]/.test(text))throw Error('Contenido binario.');return text;})();
}
export async function planResolvedApply(projectId:string,w:Workspace,d:Delivery,m:SnapshotManifest,current:FileRecord[],choices:ReadonlyMap<string,Choice>){
 const rows=analyzeConflicts(projectId,w,d,m,current),map=new Map(current.map(f=>[f.path,f])),changes:{file:FileRecord;before:string|null;blob?:Blob}[]=[],resolutions:ResolutionRecord[]=[];let bytes=0;
 for(const path of choices.keys())if(!rows.some(r=>r.path===path&&r.kind==='conflict'))throw Error('Decisión obsoleta: '+path);
 for(const r of rows){let result=r.local,blob:Blob|undefined;const choice=r.kind==='conflict'?choices.get(r.path):undefined;
  if(r.kind==='conflict'&&!choice)throw Error('Conflicto sin resolver: '+r.path);
  if(r.kind==='incoming-only'||choice?.kind==='incoming')result=r.incoming;
  if(choice?.kind==='manual'){
   if(!r.local||!r.incoming||typeof choice.text!=='string')throw Error('Fusión manual requiere dos archivos existentes.');
   blob=new Blob([choice.text]);if(blob.size>mergeLimit)throw Error('Fusión manual supera 512 KiB.');await decodeMergeText(blob);result=await record(r.path,await blob.arrayBuffer());
  }
  if(choice||r.kind==='local-only')resolutions.push({path:r.path,choice:choice?.kind??'local',base:r.base?.sha256,local:r.local?.sha256,incoming:r.incoming?.sha256,result:result?.sha256});
  if(result&&!equalFile(result,r.local)){changes.push({file:result,before:r.local?.sha256??null,blob});bytes+=result.size;map.set(r.path,result);}
 }
 if(new TextEncoder().encode(JSON.stringify(resolutions)).length>256*1024)throw Error('Demasiadas decisiones para el historial actual. Divide la entrega o revisa el inventario.');
 const expected=[...map.values()];validateInventory(expected);validateDeliveryPaths(expected);if(bytes>applyLimit)throw Error('La aplicación automática admite hasta 32 MiB de cambios.');
 if(!changes.length)throw Error('No hay escrituras necesarias. Si coincide toda la entrega, comprueba los hashes con el flujo manual; si prefieres conservar solo el estado local, descarta la entrega y confirma el inventario.');
 return {changes,expected,bytes,resolutions};
}
