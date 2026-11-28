import type {Workspace} from './development.store';
import {activeCapabilities,capabilitySummaries,currentCapability} from './capability-map';
import {requirements,currentRequirement} from './requirements-registry';
import {contextDocuments,type ContextKey} from './context-setup';
import {getTestPlan} from './test-center';
import {defaultComparison,compareDeliveries} from './regression-tracker';
import {record,safePath} from './archive';
import {excludedPath,defaultExclusions} from './workspace-policy';
import {makeBinaryZip} from './context-export';
import type {FilePreview} from './workspace-explorer';
export interface AIContextSelection {goal:string;capabilityIds:string[];requirementIds:string[];paths:string[];documents:ContextKey[];includeTests:boolean;includeGit:boolean}
export interface AIContextEntry {path:string;content:string;size:number;sha256:string}
export const AI_CONTEXT_LIMIT=8*1024*1024, AI_SOURCE_LIMIT=512*1024, AI_FILE_LIMIT=80;
const encoder=new TextEncoder();
const unique=<T>(v:T[])=>[...new Set(v)];
export function contextSourceAllowed(path:string,w:Workspace){try{safePath(path);}catch{return false;}return !excludedPath(path,w.binding?.exclusions??defaultExclusions)&& !path.split('/').some(p=>p.endsWith('.')||p.endsWith(' ')||/[<>"|?*\x7f]/.test(p)) && !/\.(?:log|pem|key|p12|pfx)$/i.test(path);}
export function contextScope(w:Workspace,capabilityIds:string[],requirementIds:string[]){
 const caps=activeCapabilities(w), summaries=capabilitySummaries(w), active=requirements(w).filter(r=>!currentRequirement(r).archived);
 const capIds=unique(capabilityIds), ids=new Set(requirementIds);
 for(const id of capIds){if(!caps.some(c=>c.id===id))throw new Error(`Capacidad no disponible: ${id}`);for(const req of summaries.get(id)?.requirementIds??[])if(active.some(r=>r.id===req))ids.add(req);}
 for(const id of requirementIds)if(!active.some(r=>r.id===id))throw new Error(`Requisito no disponible: ${id}`);
 const rows=active.filter(r=>ids.has(r.id)).map(r=>({id:r.id,...currentRequirement(r)}));
 const suggestions=unique(rows.flatMap(r=>r.files.map(f=>f.path))).sort().map(path=>{const file=w.baseline.find(f=>f.path===path);return {path,available:!!file&&file.size<=AI_SOURCE_LIMIT&&contextSourceAllowed(path,w),matches:!!file&&rows.every(r=>r.files.filter(f=>f.path===path).every(f=>f.sha256===file.sha256))};});
 return {capabilities:caps.filter(c=>capIds.includes(c.id)).map(c=>({id:c.id,...currentCapability(c)})),requirements:rows,suggestions};
}
export async function buildAIContext(w:Workspace,project:{id:string;name:string},selection:AIContextSelection,read:(path:string)=>Promise<FilePreview>,now=new Date().toISOString()):Promise<AIContextEntry[]>{
 const goal=selection.goal.trim();if(!goal||encoder.encode(goal).length>8192)throw new Error('Define el objetivo (hasta 8 KiB).');
 const scope=contextScope(w,selection.capabilityIds,selection.requirementIds),paths=unique(selection.paths),docs=unique(selection.documents);
 if(paths.length>AI_FILE_LIMIT)throw new Error('Máximo 80 archivos por paquete.');
 if(paths.length&&(!w.binding?.handleId||w.referenceNeedsReview))throw new Error('Vincula y revisa la referencia antes de incluir código.');
 const entries:AIContextEntry[]=[];let size=0;
 async function add(path:string,content:string){const data=encoder.encode(content);size+=data.length;if(size>AI_CONTEXT_LIMIT)throw new Error('El paquete supera 8 MiB; reduce la selección.');const meta=await record(path,data.buffer as ArrayBuffer);entries.push({...meta,content});}
 await add('TASK.md',`# Solicitud de implementación\n\n${goal}\n\n## Condiciones\n- Respeta los criterios de aceptación y las decisiones documentadas.\n- No presupongas que el código no incluido existe o que las pruebas históricas siguen pasando.\n- Devuelve archivos completos modificados o nuevos con rutas relativas a la raíz, y describe cambios, pruebas realizadas y pendientes.\n- No inventes resultados de pruebas. Solicita los archivos faltantes si son necesarios.\n- Conserva el historial de los tres documentos maestros.\n`);
 for(const key of docs){const doc=contextDocuments.find(d=>d.key===key);if(!doc)throw new Error('Documento desconocido.');await add(`docs/${doc.file}`,w[key]);}
 if(scope.requirements.length||scope.capabilities.length){const ids=unique(scope.requirements.flatMap(r=>[...r.deliveryIds,...r.tests.map(t=>t.deliveryId)]));const deliveries=ids.map(id=>{const d=w.deliveries.find(x=>x.id===id);return d?{id,version:d.version,attempt:d.attempt??null,appliedAt:d.appliedAt,verifiedAt:d.verifiedAt,abandonedAt:d.abandonedAt??null}:{id,missing:true};});await add('requirements/selection.json',JSON.stringify({meaning:'Revisiones actuales y vínculos declarados, no cobertura comprobada.',capabilities:scope.capabilities,requirements:scope.requirements,deliveries},null,2));}
 if(selection.includeTests){const groups=scope.requirements.flatMap(r=>r.tests),deliveries=unique(groups.map(g=>g.deliveryId));const results=deliveries.map(id=>{const d=w.deliveries.find(x=>x.id===id);if(!d)return {deliveryId:id,missing:true};const plan=getTestPlan(d);const links=groups.filter(g=>g.deliveryId===id);const cases=plan.cases.filter(c=>links.some(l=>l.caseId===c.id&&l.caseRevision===c.revision));return {deliveryId:id,version:d.version,appliedAt:d.appliedAt,abandonedAt:d.abandonedAt??null,cases,missingLinks:links.filter(l=>!cases.some(c=>c.id===l.caseId&&c.revision===l.caseRevision)),runs:plan.runs.filter(r=>cases.some(c=>c.id===r.caseId)).map(({evidence:_,...r})=>r)};});await add('tests/linked-results.json',JSON.stringify({meaning:'Resultados históricos declarados o del agente; no acreditan el código actual. Se omiten notas, logs y adjuntos.',results},null,2));const {baseId,targetId}=defaultComparison(w);if(baseId&&targetId){const matches=(cell:ReturnType<typeof compareDeliveries>[number]['before'])=>!!cell&&groups.some(l=>l.deliveryId===cell.deliveryId&&l.caseId===cell.definition.id&&l.caseRevision===cell.definition.revision);const rows=compareDeliveries(w,baseId,targetId).filter(r=>matches(r.before)||matches(r.after)).map(r=>({key:r.key,name:r.name,state:r.state,reason:r.reason,before:r.before?{revision:r.before.definition.revision,status:r.before.status,runId:r.before.run?.id??null}:null,after:r.after?{revision:r.after.definition.revision,status:r.after.status,runId:r.after.run?.id??null}:null}));if(rows.length)await add('tests/linked-regressions.json',JSON.stringify({baseId,targetId,meaning:'Comparación histórica predeterminada filtrada por vínculos exactos; no acredita el estado actual.',rows},null,2));}}
 if(selection.includeGit)await add('git/recorded-commits.json',JSON.stringify({meaning:'Commits guardados en el proyecto; no consulta HEAD ni acredita el estado actual.',commits:(w.commits??[]).slice(0,100)},null,2));
 for(const path of paths){if(!contextSourceAllowed(path,w))throw new Error(`Ruta protegida o incompatible: ${path}`);const f=w.baseline.find(f=>f.path===path);if(!f||f.size>AI_SOURCE_LIMIT)throw new Error(`Archivo fuera de la referencia o demasiado grande: ${path}`);const v=await read(path);if(v.kind!=='text'||v.text===undefined)throw new Error(`Solo texto UTF-8 admitido: ${path}`);if(v.sha256!==f.sha256||v.size!==f.size)throw new Error(`El archivo cambió: ${path}. Revisa el inventario.`);await add(`source/${path}`,v.text);const e=entries[entries.length-1];if(e.sha256!==f.sha256||e.size!==f.size)throw new Error(`No se preservaron los bytes originales: ${path}`);}
 const manifest={format:'pairtial-ai-context',schemaVersion:1,project,createdAt:now,referenceNeedsReview:!!w.referenceNeedsReview,referenceScannedAt:w.binding?.scannedAt??null,scope:{capabilityIds:scope.capabilities.map(c=>c.id),requirementIds:scope.requirements.map(r=>r.id),sourcePaths:paths,documents:docs},includesEvidenceAttachments:false,includesTerminalLogs:false,meaning:'Captura selectiva en memoria; no inventario integral, no escaneo atómico ni validación funcional.',files:entries.map(({content:_,...e})=>e)};
 await add('manifest.json',JSON.stringify(manifest,null,2));return entries;
}
export function makeAIContextZip(entries:AIContextEntry[]){return makeBinaryZip(entries.map(e=>({path:e.path,data:encoder.encode(e.content)})),AI_CONTEXT_LIMIT+128*1024);}
