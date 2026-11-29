import type {FileRecord} from './archive';
import type {Delivery,Workspace} from './development.store';
import type {DeliveryPreview} from './delivery-import';
import {suggestMappings,mapDeliveryPath,type MappingSuggestion} from './path-mapping';
import {excludedPath} from './workspace-policy';
import {versionKey} from './version-history';
import {applyLimit} from './safe-apply';

/** A receipt sequence is not a semantic release version. Explicit protocol versions take precedence. */
export function nextZipLabel(rows:readonly Delivery[]):string {
 const used=new Set(rows.map(d=>versionKey(d.version)));let n=rows.length+1;
 while(used.has(versionKey(`Entrega ${String(n).padStart(4,'0')}`)))n++;
 return `Entrega ${String(n).padStart(4,'0')}`;
}
export function zipMappingOptions(paths:readonly string[],baseline:readonly FileRecord[],rules:readonly string[]){
 const seen=new Set<string>();
 const options=suggestMappings(paths,baseline,undefined,false,rules).filter(m=>{const key=JSON.stringify(paths.filter(p=>!excludedPath(p,rules)).map(p=>{const target=mapDeliveryPath(p,m);return excludedPath(target,rules)?null:target;}));if(seen.has(key))return false;seen.add(key);return true;});
 // A nonzero unique best score is only a suggestion based on path evidence.
 // Zero matches, equal scores or a different admitted count require explicit selection.
 const top=options[0];const automatic=top&&top.matches>0&&options.every(o=>o===top||o.matches<top.matches&&o.admitted===top.admitted)?top:null;
 return {options,automatic:automatic as MappingSuggestion|null};
}
export function zipChangeSummary(preview:DeliveryPreview){
 const counts={added:0,modified:0,unchanged:0,missing:0};let bytes=0;
 for(const c of preview.changes){counts[c.kind]++;if(c.kind==='added'||c.kind==='modified')bytes+=c.after?.size??0;}
 return {...counts,bytes,writes:counts.added+counts.modified,withinLimit:bytes<=applyLimit};
}
export function zipIntention(preview:DeliveryPreview){const s=zipChangeSummary(preview);return `Entrega externa: ${s.added} archivos nuevos, ${s.modified} reemplazos, ${s.unchanged} idénticos. Objetivo funcional no declarado.`;}
export function sameZipReference(a:Workspace,b:Workspace){return a.baseline===b.baseline&&a.binding===b.binding&&a.deliveries===b.deliveries&&!b.referenceNeedsReview;}
