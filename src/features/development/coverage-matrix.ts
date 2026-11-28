import type { Workspace } from './development.store';
import type { EvidenceRecord } from './evidence-manager';
import { requirements, currentRequirement, sourceStatus, extractRequirements } from './requirements-registry';
import { activeCapabilities, capabilitySummaries, currentCapability } from './capability-map';
import { getTestPlan } from './test-center';
import { latestAppliedDelivery } from './version-history';

export type CoverageState='supported'|'historical'|'failed'|'incomplete'|'unlinked';
export const coverageLabels:Record<CoverageState,string>={supported:'Respaldo registrado',historical:'Solo histórico / referencia pendiente',failed:'Prueba fallida',incomplete:'Incompleta',unlinked:'Sin vínculos'};
export function coverageMatrix(w:Workspace, projectId:string, targetId=latestAppliedDelivery(w.deliveries)?.id, evidence?:readonly EvidenceRecord[]){
 const latest=latestAppliedDelivery(w.deliveries), target=w.deliveries.find(d=>d.id===targetId&&d.appliedAt&&!d.abandonedAt);
 const current=!!target&&target.id===latest?.id&&!w.referenceNeedsReview&&(!w.binding?.scannedAt||w.binding.scannedAt<=target.appliedAt!)&&(!w.lastRestore||w.lastRestore.verifiedAt<=target.appliedAt!);
 const reference=current?'registered':!target?'no-target':w.referenceNeedsReview?'review-required':w.lastRestore&&(!latest?.appliedAt||w.lastRestore.verifiedAt>latest.appliedAt)?'restored':target.id===latest?.id&&w.binding?.scannedAt&&w.binding.scannedAt>target.appliedAt!?'rescanned':'historical';
 const inventory=new Map(w.baseline.map(f=>[f.path,f.sha256]));
 const deliveries=new Map(w.deliveries.map(d=>[d.id,d]));
 const plan=target?getTestPlan(target):undefined;
 const lastRuns=new Map(plan?.runs.map(r=>[r.caseId,r]));
 const validEvidence=evidence?.filter(e=>e.projectId===projectId&&e.deliveryId===target?.id);
 let parsed:ReturnType<typeof extractRequirements>|undefined;try{parsed=extractRequirements(w.specification);}catch{/* sourceStatus reports unreadable */}
 const rows=requirements(w).filter(r=>!currentRequirement(r).archived).map(r=>{
  const v=currentRequirement(r), source=sourceStatus(w,r,parsed);
  const files=v.files.map(f=>({...f,status:!inventory.has(f.path)?'missing' as const:inventory.get(f.path)===f.sha256?'matching' as const:'changed' as const}));
  const deliveryLinks=v.deliveryIds.map(id=>({id,status:!deliveries.has(id)?'missing' as const:deliveries.get(id)?.abandonedAt?'abandoned' as const:deliveries.get(id)?.appliedAt?'applied' as const:'pending' as const}));
  const tests=v.tests.filter(t=>t.deliveryId===target?.id).map(t=>{
   const c=plan?.cases.find(c=>c.id===t.caseId&&c.revision===t.caseRevision), run=c?lastRuns.get(c.id):undefined;
   const status=!c?'invalid' as const:!run?'pending' as const:run.status==='failed'?'failed' as const:run.status==='passed'&&!!run.evidence.trim()&&(run.source!=='agent'||(run.command?.inventoryMatched&&run.command.state==='passed'&&run.command.exitCode===0))?'passed' as const:'pending' as const;
   const attachmentIds=validEvidence?.filter(e=>!!run&&e.runId===run.id&&e.caseId===t.caseId&&(e.source!=='agent'||(run.source==='agent'&&e.jobId===run.command?.jobId))).map(e=>e.id)??[];
   return {...t,name:c?.name??t.caseId,status,runId:run?.id??null,source:run?.source??null,hasNote:!!run?.evidence.trim(),attachmentIds};
  });
  const code=files.length===0?'none':files.every(f=>f.status==='matching')?'matching':files.every(f=>f.status==='missing')?'missing':'mismatch';
  const delivery=target&&deliveryLinks.some(d=>d.id===target.id&&d.status==='applied')?'linked':deliveryLinks.length?'other':'none';
  const test=tests.length===0?'none':tests.some(t=>t.status==='failed')?'failed':tests.every(t=>t.status==='passed')?'passed':tests.some(t=>t.status==='invalid')?'invalid':'pending';
  const evidenceStatus=evidence===undefined?'unknown':!tests.length?'none':tests.every(t=>t.attachmentIds.length>0)?'all':tests.some(t=>t.attachmentIds.length>0)?'partial':'none';
  const complete=v.state==='implemented'&&!!v.acceptance.trim()&&(source==='manual'||source==='matching')&&code==='matching'&&delivery==='linked'&&test==='passed';
  const state:CoverageState=test==='failed'?'failed':!v.files.length&&!v.deliveryIds.length&&!v.tests.length?'unlinked':complete?(current?'supported':'historical'):'incomplete';
  return {id:r.id,title:v.title,revision:v.revision,declared:v.state,priority:v.priority,source,hasAcceptance:!!v.acceptance.trim(),code,delivery,test,evidence:evidenceStatus,state,files,deliveryLinks,tests,otherTestLinks:v.tests.length-tests.length};
 });
 const byId=new Map(rows.map(r=>[r.id,r]));
 const summarize=(ids:readonly string[])=>{const unique=[...new Set(ids)],included=unique.flatMap(id=>{const row=byId.get(id);return row?[row]:[];});return {total:included.length,declared:included.filter(r=>r.declared==='implemented').length,supported:included.filter(r=>r.state==='supported').length,failed:included.filter(r=>r.state==='failed').length,passed:included.filter(r=>r.test==='passed').length,withAttachments:evidence===undefined?null:included.filter(r=>r.evidence==='all').length,excluded:unique.length-included.length};};
 const summaries=capabilitySummaries(w);
 const capabilities=activeCapabilities(w).map(c=>({id:c.id,title:currentCapability(c).title,requirementIds:summaries.get(c.id)?.requirementIds??[],...summarize(summaries.get(c.id)?.requirementIds??[])}));
 const mapped=new Set(capabilities.flatMap(c=>c.requirementIds));
 return {schemaVersion:1,meaning:'Cobertura documental registrada, no prueba de comportamiento ni escaneo del disco. Archivos comparados con el inventario de referencia actual, no una copia histórica. Resultados de la entrega seleccionada; adjuntos por intento, no verificados por bytes en esta matriz.',projectId,target:target?{id:target.id,version:target.version,appliedAt:target.appliedAt}:null,reference,evidenceAvailability:evidence===undefined?'unknown':'metadata-only',summary:summarize(rows.map(r=>r.id)),unmapped:rows.filter(r=>!mapped.has(r.id)).map(r=>r.id),capabilities,rows};
}
