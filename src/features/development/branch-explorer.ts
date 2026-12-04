import type {Delivery} from './development.store';
import {deliveryLabel} from './version-history';
export function branchLayout(rows:readonly Delivery[]){
 const unique=[...new Map(rows.map(d=>[d.id,d])).values()];
 const byId=new Map(unique.map(d=>[d.id,d]));
 const parents=new Map<string,string>();
 for(const d of unique){if(d.parentRestoreId||!d.parentDeliveryId||!byId.has(d.parentDeliveryId))continue;const seen=new Set([d.id]);let cursor:string|undefined=d.parentDeliveryId;while(cursor&&byId.has(cursor)&&!seen.has(cursor)){seen.add(cursor);const p:Delivery=byId.get(cursor)!;cursor=p.parentRestoreId?undefined:p.parentDeliveryId??undefined;}if(cursor&&seen.has(cursor))continue;parents.set(d.id,d.parentDeliveryId);}
 const children=new Map<string,string[]>();for(const [id,parent] of parents){const list=children.get(parent)??[];list.push(id);children.set(parent,list);}
 const nodes:{id:string;label:string;x:number;y:number;lane:number;origin:string;state:string}[]=[];let lanes=0;
 const roots=unique.filter(d=>!parents.has(d.id));const queue=roots.map(d=>({id:d.id,depth:0,lane:lanes++}));
 for(let i=0;i<queue.length;i++){const {id,depth,lane}=queue[i],d=byId.get(id)!;nodes.push({id,label:deliveryLabel(unique,d),x:85+depth*160,y:65+lane*90,lane,origin:parents.has(id)?'Base registrada':d.parentRestoreId?'Base de restauración no representada':d.parentDeliveryId===null?'Origen registrado':'Ascendencia desconocida',state:d.abandonedAt?'Descartada':d.appliedAt?'Aplicada':'Recibida'});(children.get(id)??[]).forEach((child,j)=>queue.push({id:child,depth:depth+1,lane:j===0?lane:lanes++}));}
 const positions=new Map(nodes.map(n=>[n.id,n]));const edges=[...parents].map(([to,from])=>({from,to}));
 return {nodes,edges,positions,width:Math.max(640,...nodes.map(n=>n.x+95)),height:Math.max(230,lanes*90+35)};
}
