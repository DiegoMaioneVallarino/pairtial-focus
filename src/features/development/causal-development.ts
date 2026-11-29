import type {Delivery,Workspace} from './development.store';
import type {developmentEvents} from './development-events';
import {compareDeliveries,type RegressionRow,type RegressionCell} from './regression-tracker';
import {currentRequirement,requirements} from './requirements-registry';

type EventReport=ReturnType<typeof developmentEvents>;
export type ObservationState='regression'|'recovered'|'stable-fail'|'stable-pass'|'ambiguous';
export interface ObservationEndpoint {deliveryId:string;version:string;appliedAt:string;runId:string;caseId:string;revision:number;status:'passed'|'failed';recordedAt:string;source:'manual'|'agent';eventId:string|null;evidenceEventIds:string[]}
export interface FileHypothesis {path:string;before:string|null;after:string|null;basis:'incoming'|'resolution';requirementIds:string[]}
export interface DevelopmentObservation {id:string;state:ObservationState;comparison:RegressionRow['state'];name:string;before:ObservationEndpoint;after:ObservationEndpoint;reason:string;limitations:string[];requirements:{id:string;revision:number;title:string}[];files:FileHypothesis[];previousId:string|null}
const stamp=(v:string|null|undefined)=>v?Date.parse(v):NaN;
const key=(...parts:string[])=>JSON.stringify(parts);
const conclusive=(r:RegressionRow)=>['regression','recovered','stable-fail','stable-pass'].includes(r.state)&&!!r.before?.run&&!!r.after?.run;
const validHash=(s:string|undefined)=>!!s&&/^[a-f0-9]{64}$/i.test(s);
/** Recorded transitions and inspection hypotheses; no causal identification. */
export function causalDevelopment(w:Workspace,report:EventReport){
 const localEvents=report.events.filter(e=>e.projectId===report.projectId),eventMap=new Map(localEvents.map(e=>[e.id,e]));
 const evidenceByRun=new Map<string,string[]>();
 for(const e of localEvents)if(e.kind==='evidence.saved')for(const l of e.links){const target=eventMap.get(l.eventId);if(l.relation==='Intento exacto'&&target?.kind==='test.recorded'&&e.deliveryId===target.deliveryId){const list=evidenceByRun.get(target.id)??[];list.push(e.id);evidenceByRun.set(target.id,list);}}
 const deliveries=new Map(w.deliveries.map(d=>[d.id,d]));
 const changes=w.deliveries.filter(d=>d.appliedAt&&!d.abandonedAt).map(d=>({id:d.id,at:stamp(d.appliedAt)}));
 const restores=localEvents.filter(e=>e.kind==='restore.verified').map(e=>stamp(e.at));
 if(w.lastRestore)restores.push(stamp(w.lastRestore.verifiedAt));
 const boundaryTimes=[...changes.map(x=>x.at),...restores].filter(Number.isFinite).sort((a,b)=>a-b);
 const unknownBoundary=changes.some(x=>!Number.isFinite(x.at))||restores.some(x=>!Number.isFinite(x));
 const observations:DevelopmentObservation[]=[];const skipped:{deliveryId:string;reason:string}[]=[];let incomparable=0,comparedPairs=0;
 const endpoint=(d:Delivery,c:RegressionCell):ObservationEndpoint=>{const r=c.run!,id=key(report.projectId,'test.recorded',d.id,r.id);return {deliveryId:d.id,version:d.version,appliedAt:d.appliedAt!,runId:r.id,caseId:c.definition.id,revision:c.definition.revision,status:r.status as 'passed'|'failed',recordedAt:r.recordedAt,source:r.source,eventId:eventMap.has(id)?id:null,evidenceEventIds:[...new Set(evidenceByRun.get(id)??[])].sort()};};
 const temporal=(d:Delivery,c:RegressionCell)=>{
  const r=c.run!,a=stamp(d.appliedAt),start=stamp(r.command?.startedAt??r.recordedAt),end=stamp(r.command?.finishedAt??r.recordedAt),recorded=stamp(r.recordedAt);
  if(![a,start,end,recorded].every(Number.isFinite)||start<=a||end<start||recorded<end)return 'Fechas del intento ausentes, incompatibles o indistinguibles de la aplicación.';
  if(changes.filter(x=>x.at===a).length!==1||restores.includes(a))return 'Aplicaciones o restauraciones simultáneas sin orden verificable.';
  if(boundaryTimes.some(t=>t>a&&t<=end))return 'Otra aplicación o restauración registrada ocurrió antes de terminar el intento.';
  if(unknownBoundary)return 'Hay aplicaciones o restauraciones con fecha desconocida.';
  return null;
 };
 for(const d of w.deliveries){
  if(!d.appliedAt||d.abandonedAt)continue;
  const parent=d.parentDeliveryId&&deliveries.get(d.parentDeliveryId);
  if(!parent||!parent.appliedAt||parent.abandonedAt||d.parentRestoreId||!(stamp(parent.appliedAt)<stamp(d.appliedAt))){skipped.push({deliveryId:d.id,reason:d.parentRestoreId?'Base restaurada: no se infiere una entrega padre.':'Sin entrega padre aplicada anterior comprobable.'});continue;}
  let rows:RegressionRow[];try{rows=compareDeliveries(w,parent.id,d.id);}catch{skipped.push({deliveryId:d.id,reason:'Comparación histórica no disponible.'});continue;}comparedPairs++;
  const changedFiles=new Map<string,Omit<FileHypothesis,'requirementIds'>>();
  for(const c of d.changes)if((c.kind==='added'||c.kind==='modified')&&validHash(c.after?.sha256)&&(!c.before||validHash(c.before.sha256))&&c.before?.sha256!==c.after?.sha256)changedFiles.set(c.path,{path:c.path,before:c.before?.sha256??null,after:c.after?.sha256??null,basis:'incoming'});
  for(const r of d.resolution?.decisions??[]){changedFiles.delete(r.path);if(r.choice!=='local'&&validHash(r.result)&&(!r.local||validHash(r.local))&&r.local!==r.result)changedFiles.set(r.path,{path:r.path,before:r.local??null,after:r.result??null,basis:'resolution'});}
  // Only explicit links from the target case/revision and target delivery; paths alone do not establish relevance.
  const linked=requirements(w).flatMap(r=>{const v=currentRequirement(r);return v&&!v.archived&&v.deliveryIds.includes(d.id)?[{id:r.id,v}]:[];});
  for(const row of rows){
   if(!conclusive(row)){incomparable++;continue;}
   const before=endpoint(parent,row.before!),after=endpoint(d,row.after!);
   const limitations=[temporal(parent,row.before!),temporal(d,row.after!)].filter((v):v is string=>v!==null);
   if(stamp(before.recordedAt)>=stamp(d.appliedAt))limitations.push('El resultado base se registró después de la aplicación de destino o al mismo tiempo.');
   if(restores.some(t=>t>stamp(parent.appliedAt)&&t<=stamp(d.appliedAt)))limitations.push('Hay una restauración registrada entre las dos aplicaciones.');
   if(changes.some(x=>x.id!==parent.id&&x.id!==d.id&&x.at>stamp(parent.appliedAt)&&x.at<stamp(d.appliedAt)))limitations.push('Hay otra aplicación registrada entre la base y el destino.');
   const state:ObservationState=limitations.length?'ambiguous':row.state as ObservationState;
   const matching=linked.filter(({v})=>v.tests.some(t=>t.deliveryId===d.id&&t.caseId===after.caseId&&t.caseRevision===after.revision));
   const files:FileHypothesis[]=[];
   if(state==='regression'||state==='recovered')for(const f of changedFiles.values()){
    const ids=matching.filter(({v})=>v.files.some(l=>l.path===f.path&&(l.sha256===f.before||l.sha256===f.after))).map(x=>x.id).sort();
    if(ids.length)files.push({...f,requirementIds:ids});
   }
   observations.push({id:key(report.projectId,parent.id,d.id,row.key,before.runId,after.runId),state,comparison:row.state,name:row.name,before,after,reason:row.reason,limitations:[...new Set(limitations)],requirements:matching.map(({id,v})=>({id,revision:v.revision,title:v.title})),files:files.sort((a,b)=>a.path.localeCompare(b.path)),previousId:null});
  }
 }
 // Follow exact run identity across successive explicit comparisons, not merely matching test names.
 const byEnd=new Map(observations.filter(o=>o.state!=='ambiguous').map(o=>[key(o.after.deliveryId,o.after.caseId,o.after.runId),o.id]));
 for(const o of observations)if(o.state!=='ambiguous')o.previousId=byEnd.get(key(o.before.deliveryId,o.before.caseId,o.before.runId))??null;
 observations.sort((a,b)=>stamp(b.after.appliedAt)-stamp(a.after.appliedAt)||a.id.localeCompare(b.id));
 return {schema:1 as const,projectId:report.projectId,scope:'Transiciones registradas e hipótesis de inspección; no identifican causas ni acreditan el estado actual. Solo última prueba por caso y entrega; registros incompletos, cambios externos y variables de entorno pueden alterar el resultado.',availability:report.availability,unresolvedEventLinks:report.unresolved,referenceNeedsReview:!!w.referenceNeedsReview,comparedPairs,incomparable,skipped,observations,counts:{regressions:observations.filter(o=>o.state==='regression').length,recoveries:observations.filter(o=>o.state==='recovered').length,persistent:observations.filter(o=>o.state==='stable-fail').length,stable:observations.filter(o=>o.state==='stable-pass').length,ambiguous:observations.filter(o=>o.state==='ambiguous').length}};
}
export function observationChain(report:ReturnType<typeof causalDevelopment>,id:string):DevelopmentObservation[]{const byId=new Map(report.observations.map(o=>[o.id,o])),seen=new Set<string>(),result:DevelopmentObservation[]=[];let next=byId.get(id);while(next&&!seen.has(next.id)){seen.add(next.id);result.push(next);next=next.previousId?byId.get(next.previousId):undefined;}return result.reverse();}
