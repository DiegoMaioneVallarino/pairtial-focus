import type { Delivery } from './development.store';

/** Version labels are human identifiers; a delivery ID identifies an individual attempt. */
export const versionKey=(label:string)=>label.trim().normalize('NFC').toLowerCase();
export const isPendingDelivery=(d:Delivery)=>!d.appliedAt&&!d.abandonedAt;
export const latestAppliedDelivery=(rows:readonly Delivery[])=>[...rows].reverse().find(d=>!!d.appliedAt&&!d.abandonedAt);
export const latestActiveDelivery=(rows:readonly Delivery[])=>[...rows].reverse().find(d=>!d.abandonedAt);
export interface VersionIdentity {versionId:string; attempt:number; parentDeliveryId:string|null; parentVersionId:string|null; parentRestoreId?:string}
export interface VersionGroup {id:string; label:string; deliveries:Delivery[]; parentVersionId:string|null|undefined; createdAt:string}
/** Legacy records keep their original IDs and ordering. Unknown ancestry stays unknown. */
export function groupVersions(rows:readonly Delivery[]):VersionGroup[]{
 const groups=new Map<string,VersionGroup>();
 for(const d of rows){const key=versionKey(d.version);let group=groups.get(key);if(!group){group={id:d.versionId??`version:${d.id}`,label:d.version,deliveries:[],parentVersionId:d.parentVersionId,createdAt:d.createdAt};groups.set(key,group);}group.deliveries.push(d);}
 return [...groups.values()];
}
export function deliveryIdentity(rows:readonly Delivery[],label:string,id:string,restore?:{id:string;verifiedAt:string}):VersionIdentity{
 if(!versionKey(label))throw new Error('La versión no puede estar vacía.');
 if(rows.some(d=>d.id===id))throw new Error('Identificador de entrega duplicado.');
 if(rows.some(isPendingDelivery))throw new Error('Resuelve la entrega pendiente antes de registrar otra.');
 const groups=groupVersions(rows),existing=groups.find(g=>versionKey(g.label)===versionKey(label));
 const base=latestAppliedDelivery(rows);const parent=base?groups.find(g=>g.deliveries.some(d=>d.id===base.id)):undefined;
 const restored=restore&&(!base?.appliedAt||restore.verifiedAt>base.appliedAt);
 return {versionId:existing?.id??`version:${id}`,attempt:(existing?.deliveries.length??0)+1,parentDeliveryId:restored?null:base?.id??null,parentVersionId:restored?null:parent?.id??null,...(restored?{parentRestoreId:restore.id}:{})};
}
export function deliveryLabel(rows:readonly Delivery[],d:Delivery){const g=groupVersions(rows).find(g=>g.deliveries.some(x=>x.id===d.id));return `${d.version} · E${String(d.attempt??((g?.deliveries.findIndex(x=>x.id===d.id)??0)+1)).padStart(3,'0')}`;}
export function abandonDelivery(rows:readonly Delivery[],id:string,reason:string,now=new Date().toISOString()):Delivery[]{
 const d=rows.find(x=>x.id===id);if(!d||!isPendingDelivery(d))throw new Error('Solo se puede descartar una entrega pendiente.');
 if(!reason.trim())throw new Error('Indica el motivo del descarte.');
 return rows.map(x=>x.id===id?{...x,abandonedAt:now,abandonReason:reason.trim().slice(0,1000)}:x);
}
/** A delivery snapshot is not a complete workspace or an installed version. */
export function matchesDeliverySnapshot(d:Delivery,m:{id:string;kind:string;deliveryId?:string;version?:string;projectId:string},projectId:string){return !!d.snapshotId&&m.id===d.snapshotId&&m.kind==='delivery'&&m.deliveryId===d.id&&m.projectId===projectId&&m.version===d.version;}
