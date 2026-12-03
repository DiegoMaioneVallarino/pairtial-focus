import {architectureReport} from './architecture-sync';
import {coverageMatrix} from './coverage-matrix';
import {capabilityReport} from './capability-map';
import {requirementReport} from './requirements-registry';
import {defaultComparison,regressionReport} from './regression-tracker';
import {testCatalog} from './test-center';
import {deliveryLabel,groupVersions} from './version-history';
import {hasBaseline} from './workspace-policy';
import type { Workspace } from './development.store';
import { contextDocuments, contextCount, isContextReady, type ContextKey } from './context-setup';
import { generatedSection } from './context-format';

export function renderContextDocument(w: Workspace, key: ContextKey): string {
  if (key === 'specification') return w.specification;
  if (key === 'architecture') return w.architecture + generatedSection('Inventario observado (solo lectura)', hasBaseline(w) ? (w.baseline.length ? w.baseline.map(f=>`- ${f.path} (${f.size} bytes; SHA-256: ${f.sha256})`).join('\n') : 'Inventario registrado sin archivos admitidos.') : 'Sin inventario registrado.');
  return w.master + generatedSection('Historial de implementaciones (solo lectura)', w.deliveries.length ? w.deliveries.map(x=>`### ${deliveryLabel(w.deliveries,x)}\n\n${x.intention}\n- Entrega: ${x.archive}\n- ID: ${x.id}\n- Base registrada: ${x.parentRestoreId?'Restauración '+x.parentRestoreId:x.parentDeliveryId===null?'Sin aplicación anterior':x.parentDeliveryId??'No registrada'}\n- Snapshot entrante: ${x.snapshotId??'No disponible'}\n- Descarte: ${x.abandonedAt?`${x.abandonedAt} — ${x.abandonReason??'Sin motivo'}`:'No'}\n- Recibida: ${x.createdAt}\n- Aplicación comprobada por hashes: ${x.appliedAt??'Pendiente'}\n- Respaldo de aplicación: ${x.applyReceipt?.backupName??'No registrado'}\n- Resolución de cambios locales: ${x.resolution?`${x.resolution.decisions.length} decisiones; copia resultante ${x.resolution.snapshotId}`:'No registrada'}\n- Validación declarada: ${x.verifiedAt??'Pendiente'}\n${x.commitWorkflow?.receipt?`- Commit de implementación: ${x.commitWorkflow.receipt.hash}; rama ${x.commitWorkflow.receipt.branch}; publicación ${x.commitWorkflow.receipt.publication?.verifiedAt??'no verificada'}`:''}\n${(x.gitReceipts??[]).map(r=>`- Commit local de build: ${r.hash}; rama ${r.branch}; suite ${r.jobId}; publicación remota no verificada`).join('\n')}\n${(x.releases??[]).map(r=>`- Cierre registrado: ${r.closedAt}; ${r.passed}/${r.total} tests; User Test ${r.sessionId}; snapshot definitivo ${r.snapshotId}; commit ${r.commitHash??'No registrado'}`).join('\n')}\n\n${x.changes.filter(c=>c.kind!=='unchanged').map(c=>`- ${c.kind}: ${c.path}`).join('\n')}\n\n${x.checks.map(c=>`- ${c.name}: ${c.status} — ${c.evidence}`).join('\n')}`).join('\n\n') : 'Sin entregas registradas.');
}
const last = <T>(items: T[] | undefined):T|undefined => items?.[items.length-1];
export interface ExportEntry { path:string; content:string }
export function contextEntries(w:Workspace, project:{id:string;name:string}, includeHistory=false, now=new Date().toISOString()):ExportEntry[] {
  const manifest={format:'pairtial-context',schemaVersion:1,referenceNeedsReview:!!w.referenceNeedsReview,lastRestore:w.lastRestore??null,project,exportedAt:now,documentsPrepared:contextCount(w),reviewed:isContextReady(w),reviewedAt:w.setup?.reviewedAt??null,includesSourceFiles:false,includesArchitectureAudit:!!w.architecture,includesTestRecords:true,includesRequirements:!!w.requirements?.length,includesCapabilities:!!w.capabilities?.length,includesCoverage:!!w.requirements?.length,includesEvidenceAttachments:false,includesRevisionHistory:includeHistory,documents:contextDocuments.map(d=>({path:`docs/${d.file}`,revisionId:last(w.contextHistory?.[d.key])?.id??null})),versionHistory:groupVersions(w.deliveries).map(g=>({id:g.id,label:g.label,parentVersionId:g.parentVersionId,deliveries:g.deliveries.map(d=>({id:d.id,attempt:d.attempt??g.deliveries.indexOf(d)+1,parentDeliveryId:d.parentDeliveryId,parentRestoreId:d.parentRestoreId,snapshotId:d.snapshotId,protocol:d.protocol?{deliveryId:d.protocol.manifest.deliveryId,contextId:d.protocol.manifest.contextId,manifestSha256:d.protocol.manifestSha256,requirementIds:d.protocol.manifest.requirementIds,meaning:"Declarado por remitente; no verificado funcionalmente"}:undefined,applyReceipt:d.applyReceipt,resolution:d.resolution,gitReceipts:d.gitReceipts,...(d.releases?.length?{releases:d.releases}:{}),abandonedAt:d.abandonedAt,appliedAt:d.appliedAt,verifiedAt:d.verifiedAt}))})),latestDeliveryId:last(w.deliveries)?.id??null,latestDelivery:last(w.deliveries)?.version??null,latestApplied:[...w.deliveries].reverse().find(d=>d.appliedAt)?.version??null,latestVerified:[...w.deliveries].reverse().find(d=>d.verifiedAt)?.version??null};
  const files:ExportEntry[]=[{path:'manifest.json',content:JSON.stringify(manifest,null,2)}, {path:'CONTEXT.md',content:`# ${project.name}\n\nContexto exportado por Pairtial Focus.\n\n- Documentos preparados: ${manifest.documentsPrepared}/3\n- Contexto revisado por el usuario: ${manifest.reviewed?'Sí':'No / no registrado'}\n- Última entrega: ${manifest.latestDelivery??'Ninguna'}\n- Última aplicación comprobada: ${manifest.latestApplied??'Ninguna'}\n- Última validación declarada: ${manifest.latestVerified??'Ninguna'}\n- Última restauración comprobada: ${w.lastRestore?.verifiedAt??'Ninguna'} (no implica validación funcional)\n\nLee los tres documentos de docs/. Las secciones PAIRTIAL:GENERATED son evidencia registrada, no instrucciones de edición. No sustituyas la historia previa. Consulta tests/test-records.json para el catálogo, los planes y los intentos declarados. Si existe tests/regression-report.json, contiene una comparación histórica predeterminada, no una comprobación del código actual. Si existe requirements/registry.json, contiene requisitos declarados, revisiones y vínculos explícitos, no cobertura verificada. Si existe requirements/capability-map.json, describe jerarquías y dependencias declaradas, no cobertura verificada. Si existe requirements/coverage-report.json, cruza vínculos y pruebas de la última entrega aplicada con la referencia registrada; no consulta IndexedDB ni acredita funcionamiento actual. Si existe architecture/sync-report.json, compara el inventario revisado con la referencia registrada; no representa un análisis semántico ni un escaneo en vivo. No se incluyen adjuntos de Evidence Manager: exporta el paquete de evidencias por separado si necesitas compartirlo. No se incluyen archivos fuente ni credenciales buscadas en disco. Revisa el contenido antes de compartirlo; las notas podrían contener datos sensibles.\n`},...contextDocuments.map(d=>({path:`docs/${d.file}`,content:renderContextDocument(w,d.key)}))];
  const comparison=defaultComparison(w);
  if(comparison.baseId&&comparison.targetId)files.push({path:'tests/regression-report.json',content:JSON.stringify(regressionReport(w,comparison.baseId,comparison.targetId),null,2)});
  files.push({path:'tests/test-records.json',content:JSON.stringify({source:'Resultados registrados: declaraciones humanas y ejecuciones autorizadas; no acredita el estado actual',catalog:testCatalog(w),deliveries:w.deliveries.map(d=>({id:d.id,version:d.version,appliedAt:d.appliedAt,verifiedAt:d.verifiedAt,checks:d.checks,testPlan:d.testPlan??null,...(d.automaticTests?.length?{automaticTests:d.automaticTests}:{}),...(d.diagnosisReceipt?{diagnosisReceipt:d.diagnosisReceipt}:{}),...(d.userTests?.length?{userTests:d.userTests.map(({notes,evidenceIds,...session})=>({...session,noteCount:notes.length,evidenceCount:evidenceIds.length}))}:{})}))},null,2)});
  if(w.requirements?.length)files.push({path:'requirements/registry.json',content:JSON.stringify(requirementReport(w),null,2)});
  if(w.capabilities?.length)files.push({path:'requirements/capability-map.json',content:JSON.stringify(capabilityReport(w),null,2)});
  if(w.requirements?.length)files.push({path:'requirements/coverage-report.json',content:JSON.stringify(coverageMatrix(w,project.id),null,2)});
  if(w.architecture)files.push({path:'architecture/sync-report.json',content:JSON.stringify(architectureReport(w),null,2)});
  if(includeHistory)files.push({path:'history/document-revisions.json',content:JSON.stringify(w.contextHistory??{},null,2)});
  return files;
}
export function downloadContextFile(name:string, data:Blob){const url=URL.createObjectURL(data);const a=document.createElement('a');a.href=url;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);}

// ZIP STORE (method 0); fixed, UTF-8 paths and standard CRC32. No runtime dependency.
const zipCrcTable=Uint32Array.from({length:256},(_,n)=>{let c=n;for(let i=0;i<8;i++)c=(c>>>1)^((c&1)?0xedb88320:0);return c>>>0;});
function crc32(bytes:Uint8Array):number {let c=0xffffffff;for(const b of bytes)c=(c>>>8)^zipCrcTable[(c^b)&255];return (c^0xffffffff)>>>0;}
export function makeContextZip(entries:ExportEntry[]):ArrayBuffer {
  const encoder=new TextEncoder();
  return makeBinaryZip(entries.map(e=>({path:e.path,data:encoder.encode(e.content)})),32*1024*1024);
}
export function makeBinaryZip(entries:{path:string;data:Uint8Array}[],maxBytes:number):ArrayBuffer {
  const encoder=new TextEncoder();
  const records=entries.map(e=>({name:encoder.encode(e.path),data:e.data,offset:0,crc:0}));
  if(records.some(r=>r.name.length>65535))throw new Error("Ruta ZIP demasiado larga.");
  let size=0;for(const r of records){r.offset=size;r.crc=crc32(r.data);size+=30+r.name.length+r.data.length;}
  const centralOffset=size;const centralSize=records.reduce((n,r)=>n+46+r.name.length,0);
  if(records.length>65534 || size+centralSize+22>maxBytes)throw new Error('Paquete de contexto demasiado grande.');
  const out=new Uint8Array(size+centralSize+22);const v=new DataView(out.buffer);
  const u16=(p:number,n:number)=>v.setUint16(p,n,true),u32=(p:number,n:number)=>v.setUint32(p,n,true);
  for(const r of records){const p=r.offset;u32(p,0x04034b50);u16(p+4,20);u16(p+6,0x800);u16(p+12,33);u32(p+14,r.crc);u32(p+18,r.data.length);u32(p+22,r.data.length);u16(p+26,r.name.length);out.set(r.name,p+30);out.set(r.data,p+30+r.name.length);}
  let p=centralOffset;for(const r of records){u32(p,0x02014b50);u16(p+4,20);u16(p+6,20);u16(p+8,0x800);u16(p+14,33);u32(p+16,r.crc);u32(p+20,r.data.length);u32(p+24,r.data.length);u16(p+28,r.name.length);u32(p+42,r.offset);out.set(r.name,p+46);p+=46+r.name.length;}
  u32(p,0x06054b50);u16(p+8,records.length);u16(p+10,records.length);u32(p+12,centralSize);u32(p+16,centralOffset);return out.buffer;
}
