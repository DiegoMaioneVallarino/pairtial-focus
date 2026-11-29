import type { Workspace } from './development.store';
import type { SnapshotManifest } from './snapshot-storage';
import type { RestoreRecord } from './restore-engine';
import type { EvidenceRecord } from './evidence-manager';
import type { ActivitySession } from '../activity/activity.types';
export interface ContextDispatch {id:string;recordedAt:string;manifestSha256:string;entryCount:number;bytes:number}
export type EventCategory='context'|'delivery'|'snapshot'|'restore'|'test'|'evidence'|'requirements'|'git'|'session';
export interface EventLink { eventId:string; relation:string }
export interface DevelopmentEvent {id:string;projectId:string;category:EventCategory;kind:string;at:string|null;title:string;detail:string;source:string;entityId:string;deliveryId?:string;links:EventLink[];durationSeconds?:number; metadata?:{status?:string;caseId?:string;runId?:string;jobId?:string;durationMs?:number;inventoryMatched?:boolean;contextManifestSha256?:string}}
export interface EventSources {snapshots?:readonly SnapshotManifest[];restores?:readonly RestoreRecord[];evidence?:readonly EvidenceRecord[];sessions?:readonly ActivitySession[]}
export const eventCategories:Record<EventCategory,string>={context:'Contexto',delivery:'Entregas',snapshot:'Snapshots',restore:'Restauraciones',test:'Pruebas',evidence:'Evidencias',requirements:'Requisitos y capacidades',git:'Git',session:'Sesiones'};
const key=(...parts:string[])=>JSON.stringify(parts);
const date=(v:string|null|undefined)=>v&&Number.isFinite(Date.parse(v))?new Date(v).toISOString():null;
export function recordContextDispatch(w:Workspace,entry:ContextDispatch):Workspace {
 if(!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(entry.id)||!date(entry.recordedAt)||!/^[0-9a-f]{64}$/.test(entry.manifestSha256)||!Number.isSafeInteger(entry.entryCount)||entry.entryCount<1||!Number.isSafeInteger(entry.bytes)||entry.bytes<0)throw Error('Registro de contexto inválido.');
 const list=w.contextDispatches??[];const old=list.find(x=>x.id===entry.id);if(old){if(old.manifestSha256!==entry.manifestSha256)throw Error('Identificador de contexto duplicado.');return w;}
 if(list.length>=1000)throw Error('Límite de 1000 registros de contexto. No se descartó historial.');
 return {...w,contextDispatches:[...list,entry]};
}
/** Projection, not an audit log. Only persisted facts with their original timestamps. */
export function developmentEvents(w:Workspace,projectId:string,sources:EventSources={}) {
 const items=new Map<string,DevelopmentEvent>();let duplicates=0;
 const add=(category:EventCategory,kind:string,entityId:string,at:string|null|undefined,title:string,detail:string,source:string,links:EventLink[]=[],deliveryId?:string,extra?:string,durationSeconds?:number,metadata?:DevelopmentEvent['metadata'])=>{
  const id=key(projectId,kind,entityId,...(extra?[extra]:[]));if(items.has(id)){duplicates++;return id;}items.set(id,{id,projectId,category,kind,entityId,at:date(at),title,detail,source,links,...(deliveryId?{deliveryId}:{}),...(durationSeconds!==undefined?{durationSeconds}:{}),...(metadata?{metadata}:{})});return id;
 };
 const link=(kind:string,id:string,relation:string,extra?:string):EventLink=>({eventId:key(projectId,kind,id,...(extra?[extra]:[])),relation});
 for(const c of w.contextDispatches??[])add('context','context.prepared',c.id,c.recordedAt,'Paquete preparado para descarga',`${c.entryCount} entradas · ${c.bytes} bytes`,'Registro local de preparación',[],undefined,undefined,undefined,{contextManifestSha256:c.manifestSha256});
 for(const [doc,revs] of Object.entries(w.contextHistory??{}))for(const r of revs??[])add('context','document.revised',r.id,r.createdAt,`Documento · ${doc}`,r.source,'Historial documental',r.restoredFrom?[link('document.revised',r.restoredFrom,'Revisión de origen')]:[]);
 const deliveries=new Map(w.deliveries.map(d=>[d.id,d]));
 for(const d of w.deliveries){
  const ancestry:EventLink[]=[];if(d.parentDeliveryId)ancestry.push(link('delivery.applied',d.parentDeliveryId,'Base de entrega'));if(d.parentRestoreId)ancestry.push(link('restore.verified',d.parentRestoreId,'Base restaurada'));if(d.protocol?.manifest.projectId===projectId)ancestry.push(link('context.prepared',d.protocol.manifest.contextId,'Contexto declarado (no autenticado)'));
  const received=link('delivery.received',d.id,'Entrega');
  add('delivery','delivery.received',d.id,d.createdAt,`Entrega ${d.version}`,`${d.changes.length} entradas analizadas`,'Historial de entregas',ancestry,d.id);
  if(d.appliedAt)add('delivery','delivery.applied',d.id,d.appliedAt,`Aplicada · ${d.version}`,d.applyReceipt?'Recibo del agente registrado':'Aplicación registrada','Historial de entregas',[received,...(d.applyReceipt?[link('snapshot.saved',d.applyReceipt.backupSnapshotId,'Respaldo previo')]:[]),...(d.resolution?[link('snapshot.saved',d.resolution.snapshotId,'Resultado de resolución')]:[])],d.id);
  for(const r of d.releases??[])add('delivery','delivery.closed',d.id,r.closedAt,`Cierre · ${r.version}`,`${r.passed}/${r.total} tests · User Test aprobado`,'Registro de cierre',[link('delivery.applied',d.id,'Aplicación'),link('snapshot.saved',r.snapshotId,'Snapshot definitivo')],d.id,r.jobId);
  if(d.abandonedAt)add('delivery','delivery.abandoned',d.id,d.abandonedAt,`Descartada · ${d.version}`,'Descarte registrado','Historial de entregas',[received],d.id);
  if(d.verifiedAt)add('delivery','delivery.validated',d.id,d.verifiedAt,`Validación declarada · ${d.version}`,'Declaración vigente, no prueba independiente','Historial de entregas',[link('delivery.applied',d.id,'Aplicación')],d.id);
  for(const r of d.testPlan?.runs??[]){const name=d.testPlan?.cases.find(c=>c.id===r.caseId)?.name??r.caseId;const links=[received];if(r.command){add('test','command.finished',d.id,r.command.finishedAt,`Comando · ${r.command.label}`,`${r.command.state} · salida ${r.command.exitCode??'sin código'} · inventario ${r.command.inventoryMatched?'coincidente':'no acreditado'}`,'Resultado del agente registrado',[received],d.id,r.command.jobId,undefined,{status:r.command.state,jobId:r.command.jobId,durationMs:r.command.durationMs,inventoryMatched:r.command.inventoryMatched});links.push(link('command.finished',d.id,'Ejecución registrada',r.command.jobId));}add('test','test.recorded',d.id,r.recordedAt,`${name} · ${r.status}`,r.source==='agent'?'Resultado del agente':'Declaración humana','Historial de intentos',links,d.id,r.id,undefined,{status:r.status,caseId:r.caseId,runId:r.id});}
 }
 for(const s of sources.snapshots??[])if(s.projectId===projectId){const d=s.deliveryId&&deliveries.get(s.deliveryId);const links=d&&d.snapshotId===s.id&&s.kind==='delivery'&&s.version===d.version?[link('delivery.received',d.id,'Snapshot de entrega')]:[];add('snapshot','snapshot.saved',s.id,s.createdAt,s.kind==='delivery'?'Snapshot entrante':'Snapshot de workspace',`${s.files.length} archivos`,'Metadatos IndexedDB; bytes no verificados',links,links.length&&d?d.id:undefined);}
 for(const r of sources.restores??[])if(r.plan.projectId===projectId){add('restore','restore.prepared',r.plan.id,r.plan.createdAt,'Restauración preparada',r.plan.mode,'Historial de restauraciones',[link('snapshot.saved',r.plan.sourceId,'Fuente'),link('snapshot.saved',r.backupId,'Respaldo')]);if(r.verifiedAt)add('restore','restore.verified',r.plan.id,r.verifiedAt,'Restauración comprobada','Inventario registrado como coincidente','Historial de restauraciones',[link('restore.prepared',r.plan.id,'Plan')]);}
 // Only the last known restore survives in the workspace when IndexedDB is unavailable.
 if(w.lastRestore&&!items.has(key(projectId,'restore.verified',w.lastRestore.id)))add('restore','restore.verified',w.lastRestore.id,w.lastRestore.verifiedAt,'Restauración comprobada (referencia)','Detalle del plan no disponible','Referencia del workspace',[link('snapshot.saved',w.lastRestore.sourceId,'Fuente')]);
 for(const e of sources.evidence??[])if(e.projectId===projectId){const links:EventLink[]=[];const d=deliveries.get(e.deliveryId);if(d)links.push(link('delivery.received',d.id,'Entrega'));if(e.runId&&d?.testPlan?.runs.some(r=>r.id===e.runId&&r.caseId===e.caseId))links.push(link('test.recorded',d.id,'Intento exacto',e.runId));add('evidence','evidence.saved',e.id,e.createdAt,`Evidencia · ${e.kind}`,`${e.size} bytes · ${e.source}`,'Metadatos IndexedDB; contenido no verificado',links,e.deliveryId);}
 for(const r of w.requirements??[])for(const v of r.revisions)add('requirements','requirement.revised',r.id,v.recordedAt,`${r.id} · ${v.title}`,`Rev. ${v.revision} · ${v.archived?'archivado':v.state}`,'Registro de requisitos',v.deliveryIds.map(id=>link('delivery.received',id,'Vínculo declarado')),undefined,String(v.revision));
 for(const c of w.capabilities??[])for(const v of c.revisions)add('requirements','capability.revised',c.id,v.recordedAt,`${c.id} · ${v.title}`,`Rev. ${v.revision} · ${v.archived?'archivada':'activa'}`,'Mapa de capacidades',[],undefined,String(v.revision));
 for(const c of w.commits??[])add('git','git.recorded',c.hash,c.date,'Commit registrado',c.hash.slice(0,12),'Fecha de autor Git; no fecha de importación');
 for(const s of sources.sessions??[])if(s.projectId===projectId&&Number.isFinite(s.durationSeconds)&&s.durationSeconds>0)add('session','session.completed',s.id,s.endedAt,'Sesión registrada',s.source,'Ledger de actividad',[],undefined,undefined,s.durationSeconds);
 let unresolved=0;for(const e of items.values()){e.links=e.links.filter(l=>{if(items.has(l.eventId)&&l.eventId!==e.id)return true;unresolved++;return false;});}
 const events=[...items.values()].sort((a,b)=> (b.at??'').localeCompare(a.at??'')||a.id.localeCompare(b.id));
 return {schema:1 as const,projectId,meaning:'Proyección de registros disponibles, no auditoría inmutable ni inferencia causal.',availability:{snapshots:sources.snapshots!==undefined,restores:sources.restores!==undefined,evidence:sources.evidence!==undefined,sessions:sources.sessions!==undefined},duplicates,unresolved,events};
}
