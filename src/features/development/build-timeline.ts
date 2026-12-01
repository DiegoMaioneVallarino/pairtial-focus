import type {Delivery} from './development.store';
export function timelineEntries(rows:readonly Delivery[]){
 const seen=new Map<string,number>();
 return rows.map((delivery,index)=>{const parent=delivery.parentDeliveryId==null?undefined:seen.get(delivery.parentDeliveryId);const branch=delivery.gitReceipts?.at(-1)?.branch;const entry={delivery,index,parent,branch,fork:parent!==undefined&&parent!==index-1,restored:!!delivery.parentRestoreId};seen.set(delivery.id,index);return entry;});
}
export function timelineIndex(value:number,length:number){return length>0?Math.max(0,Math.min(length-1,Math.round(Number.isFinite(value)?value:0))):-1;}
