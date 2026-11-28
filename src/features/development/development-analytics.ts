import type { Workspace } from './development.store';
import { developmentEvents, eventCategories } from './development-events';
import { compareDeliveries } from './regression-tracker';
type Report=ReturnType<typeof developmentEvents>;
const DAY=86400000;
const median=(values:number[])=>{const a=[...values].sort((x,y)=>x-y),m=Math.floor(a.length/2);return a.length?(a[m]+a[Math.floor((a.length-1)/2)])/2:null;};
const timestamp=(value:string|null|undefined)=>value?Date.parse(value):NaN;
/** UTC calendar-day window, inclusive start / exclusive end. No inferred work time or causal attribution. */
export function developmentAnalytics(w:Workspace,report:Report,days:7|30|90,now=new Date().toISOString()){
 if(![7,30,90].includes(days)||!Number.isFinite(timestamp(now)))throw Error('Intervalo inválido.');
 const end=Math.floor(timestamp(now)/DAY)*DAY+DAY,start=end-days*DAY;
 const inRange=(at:string|null|undefined)=>timestamp(at)>=start&&timestamp(at)<end;
 const events=report.events.filter(e=>e.projectId===report.projectId&&inRange(e.at));
 const count=(kind:string)=>events.filter(e=>e.kind===kind).length;
 const deliveryMap=new Map(w.deliveries.map(d=>[d.id,d]));
 const applied=events.filter(e=>e.kind==='delivery.applied'&&deliveryMap.has(e.entityId));
 const latencies=applied.flatMap(e=>{const d=deliveryMap.get(e.entityId)!;const ms=timestamp(e.at)-timestamp(d.createdAt);return Number.isFinite(ms)&&ms>=0?[ms]:[];});
 const tests=events.filter(e=>e.kind==='test.recorded');
 const passed=tests.filter(e=>e.metadata?.status==='passed').length,failed=tests.filter(e=>e.metadata?.status==='failed').length;
 const comparisons=applied.flatMap(e=>{const d=deliveryMap.get(e.entityId)!,parent=d.parentDeliveryId&&deliveryMap.get(d.parentDeliveryId);if(!parent||d.abandonedAt||parent.abandonedAt||!parent.appliedAt||!(timestamp(parent.appliedAt)<timestamp(d.appliedAt)))return [];try{const rows=compareDeliveries(w,parent.id,d.id);return [{baseId:parent.id,targetId:d.id,regressions:rows.filter(r=>r.state==='regression').length,recoveries:rows.filter(r=>r.state==='recovered').length,comparable:rows.filter(r=>['regression','recovered','stable-pass','stable-fail'].includes(r.state)).length}];}catch{return [];}});
 const received=events.filter(e=>e.kind==='delivery.received');
 const corrections=received.filter(e=>{const d=deliveryMap.get(e.entityId);return typeof d?.attempt==='number'&&d.attempt>1;}).length;
 const buckets=Array.from({length:days},(_,i)=>({date:new Date(start+i*DAY).toISOString().slice(0,10),received:0,applied:0,validated:0,passed:0,failed:0}));
 for(const e of events){const b=buckets[Math.floor((timestamp(e.at)-start)/DAY)];if(e.kind==='delivery.received')b.received++;if(e.kind==='delivery.applied')b.applied++;if(e.kind==='delivery.validated')b.validated++;if(e.kind==='test.recorded'&&e.metadata?.status==='passed')b.passed++;if(e.kind==='test.recorded'&&e.metadata?.status==='failed')b.failed++;}
 return {schema:1 as const,projectId:report.projectId,scope:'Métricas de registros disponibles, UTC. No auditoría, productividad ni causalidad. Validaciones vigentes, no historial completo.',start:new Date(start).toISOString(),endExclusive:new Date(end).toISOString(),days,availability:report.availability,unknownDates:report.events.filter(e=>e.projectId===report.projectId&&!Number.isFinite(timestamp(e.at))).length,events:events.length,received:received.length,applied:applied.length,validated:count('delivery.validated'),corrections,correctionKnown:received.filter(e=>typeof deliveryMap.get(e.entityId)?.attempt==='number').length,abandoned:count('delivery.abandoned'),applicationMedianMs:median(latencies),applicationSamples:latencies.length,tests:{passed,failed,other:tests.length-passed-failed,passRate:passed+failed?passed/(passed+failed):null},regressions:comparisons.reduce((n,c)=>n+c.regressions,0),recoveries:comparisons.reduce((n,c)=>n+c.recoveries,0),comparisons,sessionSeconds:report.availability.sessions?events.filter(e=>e.kind==='session.completed').reduce((n,e)=>n+(e.durationSeconds??0),0):null,categories:Object.keys(eventCategories).map(category=>({category,count:events.filter(e=>e.category===category).length})),buckets};
}
