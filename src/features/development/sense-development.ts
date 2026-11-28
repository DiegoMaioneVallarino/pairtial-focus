import type {Workspace} from './development.store';
import type {WorkspaceTab} from './workspace-view';
import {contextCount,isContextReady} from './context-setup';
import {hasBaseline} from './workspace-policy';
import {latestAppliedDelivery,isPendingDelivery} from './version-history';
import {getTestPlan,currentChecks} from './test-center';
import {compareDeliveries} from './regression-tracker';
import {coverageMatrix} from './coverage-matrix';
import {architectureReport} from './architecture-sync';
import {activeCapabilities,capabilitySummaries,currentCapability} from './capability-map';
import {currentRequirement,requirements} from './requirements-registry';

export type SensePriority='blocker'|'attention'|'review';
export type SenseCategory='context'|'workspace'|'delivery'|'testing'|'architecture'|'requirements'|'capabilities';
export interface SenseFinding {id:string;priority:SensePriority;category:SenseCategory;title:string;reason:string;action:string;target:WorkspaceTab;deliveryId?:string;references:string[]}
export const sensePriorities:Record<SensePriority,string>={blocker:'Prioridad inmediata',attention:'Requiere atención',review:'Revisión sugerida'};
const rank:Record<SensePriority,number>={blocker:0,attention:1,review:2};
/** Read-only, deterministic recommendations on recorded data. No disk scan or inferred causal links. */
export function senseDevelopment(w:Workspace,projectId:string){
 const findings:SenseFinding[]=[];const unavailable:string[]=[];
 const add=(id:string,priority:SensePriority,category:SenseCategory,title:string,reason:string,action:string,target:WorkspaceTab,references:string[]=[],deliveryId?:string)=>findings.push({id,priority,category,title,reason,action,target,references,...(deliveryId?{deliveryId}:{})});
 const docs=contextCount(w),known=hasBaseline(w),latest=latestAppliedDelivery(w.deliveries);
 const restored=!!w.lastRestore&&(!latest?.appliedAt||w.lastRestore.verifiedAt>latest.appliedAt);
 const rescanned=!!latest?.appliedAt&&!!w.binding?.scannedAt&&w.binding.scannedAt>latest.appliedAt;
 const current=!!latest&&!restored&&!rescanned&&!w.referenceNeedsReview&&known;
 if(docs<3)add('context.missing',w.setup?'blocker':'attention','context','Completar documentos maestros',`${docs} de 3 documentos preparados.`, 'Abrir contexto','docs');
 else if(w.setup&&!isContextReady(w))add('context.review','blocker','context','Revisar los documentos maestros','El contexto todavía no tiene una revisión humana vigente.','Revisar contexto','docs');
 if(w.referenceNeedsReview)add('workspace.review','blocker','workspace','Revisar referencia del proyecto','El inventario está marcado como pendiente de revisión. No se acredita el estado actual con pruebas anteriores.','Abrir archivos','files');
 else if(!known)add('workspace.missing','attention','workspace','Registrar inventario','No hay inventario de referencia confirmado.','Vincular carpeta','files');
 if(restored||rescanned)add('workspace.historical','attention','workspace','Resultados anteriores no acreditan la referencia actual',restored?'Existe una restauración posterior a la última aplicación.':'Se registró un inventario posterior a la última aplicación.','Revisar referencia','files',restored&&w.lastRestore?[w.lastRestore.id]:[]);
 for(const d of w.deliveries.filter(isPendingDelivery))add(`delivery.pending:${d.id}`,'attention','delivery',`Entrega ${d.version} pendiente`,'La entrega está registrada pero todavía no aplicada. Revisa los cambios antes de autorizar.','Inspeccionar entrega','versions',[d.id],d.id);
 if(current&&latest){
  const checks=currentChecks(getTestPlan(latest)),failed=checks.filter(c=>c.status==='failed'),pending=checks.filter(c=>c.status==='pending'||c.status==='passed'&&!c.evidence.trim());
  const parent=w.deliveries.find(d=>d.id===latest.parentDeliveryId&&d.appliedAt&&!d.abandonedAt);
  let regressions:string[]=[];
  if(parent&&parent.appliedAt!<latest.appliedAt!){try{regressions=compareDeliveries(w,parent.id,latest.id).filter(r=>r.state==='regression').map(r=>r.name);}catch{unavailable.push('Comparación de regresiones');}}
  if(regressions.length)add('testing.regressions','blocker','testing',`${regressions.length} regresiones registradas`,'Comparación con la entrega padre explícita; no demuestra la causa del fallo.','Inspeccionar pruebas','tests',regressions,latest.id);
  if(failed.length)add('testing.failed','blocker','testing',`${failed.length} pruebas con fallo vigente`,'Últimos resultados registrados en la última entrega aplicada.','Revisar pruebas','tests',failed.map(c=>c.name),latest.id);
  if(pending.length||!checks.length)add('testing.pending','attention','testing','Completar comprobaciones',checks.length?`${pending.length} pruebas pendientes o sin evidencia declarada.`:'La entrega no tiene pruebas registradas.','Abrir Test Center','tests',pending.map(c=>c.name),latest.id);
  if(!latest.verifiedAt&&!failed.length&&!pending.length&&checks.length)add('testing.validation','review','testing','Entrega lista para revisión de validación','Todas las pruebas registradas tienen resultado correcto y evidencia declarada. La validación sigue siendo humana.','Revisar validación','tests',[latest.id],latest.id);
 }
 try{const a=architectureReport(w);if(a.error)add('architecture.invalid','attention','architecture','Revisar documento arquitectónico',a.error,'Abrir arquitectura','docs');else if(a.reference==='registered'&&w.architecture.trim()){const n=a.summary.added+a.summary.removed+a.summary.modified;if(a.scopeChanged||!a.hasReviewedInventory)add('architecture.scope','review','architecture','Revisar inventario arquitectónico',a.scopeChanged?'Cambió el alcance del inventario.':'Todavía no hay inventario arquitectónico revisado.','Abrir arquitectura','docs');if(n||a.summary.missingReferences)add('architecture.drift','attention','architecture','Divergencias arquitectónicas registradas',`${n} diferencias de inventario y ${a.summary.missingReferences} referencias ausentes. No es un escaneo físico.`, 'Revisar arquitectura','docs',[...a.deltas.filter(d=>d.state!=='unchanged').map(d=>d.path),...a.references.filter(r=>r.state==='missing').map(r=>r.path)]);}}catch{unavailable.push('Arquitectura');}
 try{const coverage=coverageMatrix(w,projectId),rows=coverage.rows,unlinked=rows.filter(r=>r.state==='unlinked'),gaps=rows.filter(r=>r.declared==='implemented'&&r.state!=='supported');
  if(!rows.length)add('requirements.empty','review','requirements','Preparar registro de requisitos','No hay requisitos activos registrados.','Abrir requisitos','requirements');
  if(unlinked.length)add('requirements.unlinked','review','requirements',`${unlinked.length} requisitos sin vínculos técnicos`,'Relaciona los requisitos con archivos, entregas o pruebas según corresponda.','Abrir requisitos','requirements',unlinked.map(r=>r.id));
  if(gaps.length)add('requirements.gaps','attention','requirements',`${gaps.length} requisitos implementados sin respaldo actual`,'La implementación declarada no equivale a cobertura documental vigente.','Abrir cobertura','coverage',gaps.map(r=>r.id));
  const stale=requirements(w).filter(r=>!currentRequirement(r).archived&&rows.some(x=>x.id===r.id&&x.source!=='manual'&&x.source!=='matching'));
  if(stale.length)add('requirements.source','review','requirements','Revisar requisitos de origen documental',`${stale.length} requisitos tienen una fuente no coincidente o no disponible.`, 'Abrir requisitos','requirements',stale.map(r=>r.id));
 }catch{unavailable.push('Cobertura y requisitos');}
 try{const caps=activeCapabilities(w),summaries=capabilitySummaries(w);const ready:string[]=[],blocked:string[]=[];for(const c of caps){const v=currentCapability(c),s=summaries.get(c.id);const deps=v.dependencyIds.filter(id=>summaries.get(id)?.state!=='implemented');if(deps.length)blocked.push(`${c.id} → ${deps.join(', ')}`);else if(s?.state==='implemented')ready.push(c.id);}
 if(blocked.length)add('capabilities.dependencies','attention','capabilities',`${blocked.length} capacidades con prerrequisitos pendientes`,'Dependencias declaradas no implementadas o sin registro activo; no prueba un bloqueo de ejecución.','Abrir capacidades','capabilities',blocked);
 if(ready.length)add('capabilities.review','review','capabilities',`${ready.length} capacidades listas para revisión declarada`,'Sus requisitos están declarados como implementados y sus dependencias directas también. Revisa la cobertura antes de considerarlas verificadas.','Abrir cobertura','coverage',ready);
 }catch{unavailable.push('Capacidades');}
 findings.sort((a,b)=>rank[a.priority]-rank[b.priority]||a.id.localeCompare(b.id,'en'));
 return {schema:1 as const,projectId,scope:'Recomendaciones deterministas sobre registros locales. Sin escaneo de disco, ejecución, inferencia causal ni verificación de adjuntos.',reference:current?'registered':restored||rescanned?'historical':w.referenceNeedsReview?'review-required':'unconfirmed',latestDeliveryId:latest?.id??null,unavailable,findings,counts:{blocker:findings.filter(f=>f.priority==='blocker').length,attention:findings.filter(f=>f.priority==='attention').length,review:findings.filter(f=>f.priority==='review').length}};
}
