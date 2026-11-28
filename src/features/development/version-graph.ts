import type {Delivery} from './development.store';
import type {SnapshotManifest} from './snapshot-storage';
import type {RestoreRecord} from './restore-engine';
import {deliveryState} from './workspace-view';
import {deliveryLabel,matchesDeliverySnapshot} from './version-history';
export type GraphKind='delivery'|'snapshot'|'restore';
export type GraphRelation='base'|'incoming'|'source'|'backup';
export interface GraphNode {id:string;kind:GraphKind;ref:string;title:string;subtitle:string;date:string;state:string;warnings:string[];x:number;y:number;lane:number}
export interface GraphEdge {from:string;to:string;kind:GraphRelation}
export const graphNodeWidth=216,graphNodeHeight=90;
const key=(kind:GraphKind,id:string)=>`${kind}:${id}`;
const dateValue=(s:string)=>{const n=Date.parse(s);return Number.isFinite(n)?n:0;};
export function buildVersionGraph(projectId:string,deliveries:readonly Delivery[],snapshots:readonly SnapshotManifest[],restores:readonly RestoreRecord[],availability={snapshots:true,restores:true}){
 const nodes=new Map<string,GraphNode>(),edges:GraphEdge[]=[];const add=(kind:GraphKind,ref:string,title:string,subtitle:string,date:string,state:string)=>{const id=key(kind,ref);if(!nodes.has(id))nodes.set(id,{id,kind,ref,title,subtitle,date,state,warnings:[],x:0,y:0,lane:0});};
 const ss=snapshots.filter(s=>s.projectId===projectId),rr=restores.filter(r=>r.plan.projectId===projectId);const sm=new Map(ss.map(s=>[s.id,s])),rm=new Map(rr.map(r=>[r.plan.id,r])),dm=new Map(deliveries.map(d=>[d.id,d]));
 for(const d of deliveries)add('delivery',d.id,deliveryLabel(deliveries,d),d.intention,d.createdAt,deliveryState(d));
 for(const s of ss)add('snapshot',s.id,s.label,`${s.files.length} archivos · ${s.kind==='workspace'?'Carpeta':'Entrante'}`,s.createdAt,s.kind);
 for(const r of rr)add('restore',r.plan.id,'Restauración',`${r.plan.rootName} · ${r.plan.mode==='exact'?'Exacta':r.plan.mode==='selected'?'Selectiva':'Todos los archivos'}`,r.plan.createdAt,r.verifiedAt?'checked':'prepared');
 const warn=(id:string,msg:string)=>nodes.get(id)?.warnings.push(msg);
 const link=(from:string,to:string,kind:GraphRelation)=>{if(from!==to&&nodes.has(from)&&nodes.has(to)&&!edges.some(e=>e.from===from&&e.to===to&&e.kind===kind))edges.push({from,to,kind});};
 for(const d of deliveries){const id=key('delivery',d.id);
  if(d.parentRestoreId){const r=rm.get(d.parentRestoreId);if(r?.verifiedAt)link(key('restore',r.plan.id),id,'base');else warn(id,availability.restores?'Restauración base no disponible o no comprobada.':'No se pudo consultar la restauración base.');}
  else if(d.parentDeliveryId){const p=dm.get(d.parentDeliveryId);if(p&&p.id!==d.id)link(key('delivery',p.id),id,'base');else warn(id,'Entrega base no disponible o inválida.');}
  else if(d.parentDeliveryId===undefined)warn(id,'Ascendencia histórica no registrada.');
  if(d.snapshotId){const s=sm.get(d.snapshotId);if(s&&matchesDeliverySnapshot(d,s,projectId))link(key('snapshot',s.id),id,'incoming');else warn(id,availability.snapshots?'Copia entrante ausente o incompatible.':'No se pudo consultar la copia entrante.');}
 }
 for(const s of ss)if(s.kind==='delivery'&&!edges.some(e=>e.from===key('snapshot',s.id)&&e.kind==='incoming'))warn(key('snapshot',s.id),'Sin enlace de entrega confirmado.');
 for(const r of rr){const id=key('restore',r.plan.id);const source=sm.get(r.plan.sourceId),backup=sm.get(r.backupId);
  if(source)link(key('snapshot',source.id),id,'source');else warn(id,availability.snapshots?'Copia histórica no disponible.':'No se pudo consultar la copia histórica.');
  if(backup?.kind==='workspace'&&backup.rootHandleId===r.plan.rootHandleId)link(key('snapshot',backup.id),id,'backup');else warn(id,availability.snapshots?'Respaldo previo ausente o incompatible.':'No se pudo consultar el respaldo previo.');
 }
 // Branches are derived only from explicitly recorded base edges; no chronological guesses.
 const ordered=[...nodes.values()].sort((a,b)=>dateValue(a.date)-dateValue(b.date)||a.id.localeCompare(b.id));
 const children=new Map<string,number>();let maxBranch=0;
 for(const n of ordered.filter(n=>n.kind==='delivery')){const parent=edges.find(e=>e.to===n.id&&e.kind==='base');if(parent){const count=children.get(parent.from)??0;children.set(parent.from,count+1);const p=nodes.get(parent.from);n.lane=count===0&&p?.kind==='delivery'?p.lane:count===0?0:++maxBranch;maxBranch=Math.max(maxBranch,n.lane);}}
 ordered.forEach((n,i)=>{n.x=32+i*252;n.y=n.kind==='snapshot'?56:n.kind==='restore'?56+(maxBranch+2)*132:56+(n.lane+1)*132;});
 return {nodes:ordered,edges,width:Math.max(700,64+ordered.length*252),height:Math.max(420,100+(maxBranch+3)*132),branches:[...children.values()].filter(n=>n>1).length};
}
export function graphEdgePath(a:GraphNode,b:GraphNode){const direction=b.x>=a.x?1:-1;const x=a.x+(direction===1?graphNodeWidth:0),y=a.y+graphNodeHeight/2,tx=b.x+(direction===1?0:graphNodeWidth),ty=b.y+graphNodeHeight/2;const bend=Math.max(36,Math.abs(tx-x)*.45)*direction;return `M ${x} ${y} C ${x+bend} ${y}, ${tx-bend} ${ty}, ${tx} ${ty}`;}
export function graphZoom(value:number){return Math.max(.3,Math.min(1.5,Number.isFinite(value)?value:1));}
