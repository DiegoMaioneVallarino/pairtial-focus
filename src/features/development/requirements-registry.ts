import type { Workspace } from './development.store';
import { getTestPlan } from './test-center';
import { manualContent } from './context-format';

export const requirementStates=['planned','in-progress','implemented'] as const;
export const requirementPriorities=['low','normal','high','critical'] as const;
export type RequirementState=typeof requirementStates[number];
export type RequirementPriority=typeof requirementPriorities[number];
export interface RequirementTestLink { deliveryId:string; caseId:string; caseRevision:number }
export interface RequirementFileLink { path:string; sha256:string }
export interface RequirementInput { title:string; description:string; acceptance:string; priority:RequirementPriority; state:RequirementState; deliveryIds:string[]; files:RequirementFileLink[]; tests:RequirementTestLink[] }
export interface RequirementRevision extends RequirementInput { revision:number; recordedAt:string; archived:boolean; source?:{text:string; documentRevisionId:string|null} }
export interface Requirement { id:string; revisions:RequirementRevision[] }
export interface RequirementCandidate { id:string; title:string; line:number }
export const MAX_REQUIREMENTS=500, MAX_REQUIREMENT_BYTES=768*1024;
export const currentRequirement=(r:Requirement)=>r.revisions[r.revisions.length-1];
export const requirements=(w:Workspace)=>w.requirements??[];
const validId=(id:string)=>/^REQ-\d{3,8}$/.test(id)&&Number(id.slice(4))>0;
const bytes=(s:string)=>new TextEncoder().encode(s).length;
function text(s:string,max:number,label:string,required=false){const value=s.trim();if((required&&!value)||bytes(value)>max)throw new Error(`${label}: ${required?'texto obligatorio, ':''}máximo ${max} bytes.`);return value;}
function budget(w:Workspace,rows:Requirement[]):Workspace{if(rows.length>MAX_REQUIREMENTS||bytes(JSON.stringify(rows))>MAX_REQUIREMENT_BYTES)throw new Error('Límite del registro alcanzado. No se eliminó ninguna revisión.');return {...w,requirements:rows};}
export function nextRequirementId(w:Workspace){let sourceIds:string[]=[];try{const parsed=extractRequirements(w.specification);sourceIds=[...parsed.candidates.map(c=>c.id),...parsed.duplicates];}catch{/* A malformed document cannot reserve IDs reliably. */}const n=Math.max(0,...requirements(w).map(r=>Number(r.id.slice(4))||0),...sourceIds.map(id=>Number(id.slice(4))))+1;if(n>99999999)throw new Error('Se agotaron los identificadores.');return `REQ-${String(n).padStart(3,'0')}`;}
function distinct<T>(items:T[],key:(x:T)=>string){if(items.length>40||new Set(items.map(key)).size!==items.length)throw new Error('Vínculos duplicados o límite de 40 por tipo.');return items;}
export function saveRequirement(w:Workspace,id:string,input:RequirementInput,expectedRevision?:number,now=new Date().toISOString()):Workspace{
 const rows=requirements(w),previous=rows.find(r=>r.id===id),old=previous&&currentRequirement(previous);
 if(!validId(id)||(!old&&expectedRevision!==undefined)||(old&&old.revision!==expectedRevision))throw new Error('Identificador inválido o revisión desactualizada.');
 if(!requirementStates.includes(input.state)||!requirementPriorities.includes(input.priority))throw new Error('Estado o prioridad inválidos.');
 const acceptance=text(input.acceptance,4096,'Criterios de aceptación');if(input.state==='implemented'&&!acceptance)throw new Error('Define criterios de aceptación antes de declarar una implementación.');
 const deliveryIds=distinct(input.deliveryIds,x=>x);for(const d of deliveryIds)if(!w.deliveries.some(x=>x.id===d))throw new Error('La entrega no pertenece al proyecto.');
 const files=distinct(input.files,x=>x.path);for(const f of files)if(!w.baseline.some(x=>x.path===f.path&&x.sha256===f.sha256)&&!old?.files.some(x=>x.path===f.path&&x.sha256===f.sha256))throw new Error('El archivo no coincide con el inventario registrado.');
 const tests=distinct(input.tests,x=>JSON.stringify([x.deliveryId,x.caseId]));for(const t of tests){const d=w.deliveries.find(x=>x.id===t.deliveryId);if(!d||!getTestPlan(d).cases.some(c=>c.id===t.caseId&&c.revision===t.caseRevision))throw new Error('La prueba no pertenece a la entrega o su revisión no coincide.');}
 const value:RequirementRevision={title:text(input.title,240,'Título',true),description:text(input.description,4096,'Descripción'),acceptance,priority:input.priority,state:input.state,deliveryIds:[...deliveryIds],files:files.map(x=>({path:x.path,sha256:x.sha256})),tests:tests.map(x=>({deliveryId:x.deliveryId,caseId:x.caseId,caseRevision:x.caseRevision})),revision:(old?.revision??0)+1,recordedAt:now,archived:old?.archived??false,...(old?.source?{source:old.source}:{})};
 if(old&&JSON.stringify({...old,revision:0,recordedAt:''})===JSON.stringify({...value,revision:0,recordedAt:''}))return w;
 return budget(w,previous?rows.map(r=>r.id===id?{...r,revisions:[...r.revisions,value]}:r):[...rows,{id,revisions:[value]}]);
}
export function archiveRequirement(w:Workspace,id:string,revision:number,archived:boolean,now=new Date().toISOString()):Workspace{
 const r=requirements(w).find(x=>x.id===id),old=r&&currentRequirement(r);if(!r||!old||old.revision!==revision)throw new Error('La revisión cambió.');if(old.archived===archived)return w;
 return budget(w,requirements(w).map(x=>x.id===id?{...x,revisions:[...x.revisions,{...old,revision:revision+1,archived,recordedAt:now}]}:x));
}
/** Explicit IDs in simple Markdown table rows, headings or list entries; no semantic inference. */
export function extractRequirements(specification:string):{candidates:RequirementCandidate[];duplicates:string[]}{
 const found=new Map<string,RequirementCandidate>(),duplicates=new Set<string>();let fence:string|null=null;
 manualContent(specification).split(/\r?\n/).forEach((line,i)=>{const marker=line.match(/^\s*(`{3,}|~{3,})/);if(marker){if(!fence)fence=marker[1];else if(marker[1][0]===fence[0]&&marker[1].length>=fence.length)fence=null;return;}if(fence)return;
 const m=line.match(/^\s*\|\s*(REQ-\d{3,8})\s*\|\s*([^|]+)\|/)??line.match(/^\s*(?:#{1,6}\s+|[-*+]\s+|\d+\.\s+)(REQ-\d{3,8})\s*[:—–-]\s*(.+)$/);if(!m||!validId(m[1]))return;const title=m[2].trim();if(!title)return;if(found.has(m[1]))duplicates.add(m[1]);else found.set(m[1],{id:m[1],title,line:i+1});});
 return {candidates:[...found.values()].filter(c=>!duplicates.has(c.id)),duplicates:[...duplicates]};
}
export function importRequirements(w:Workspace,ids:string[],expectedSpecification:string,now=new Date().toISOString()):Workspace{
 if(w.specification!==expectedSpecification)throw new Error('Las especificaciones cambiaron; vuelve a revisar las sugerencias.');
 const {candidates}=extractRequirements(w.specification);if(!ids.length||new Set(ids).size!==ids.length)throw new Error('Selecciona requisitos únicos.');
 let next=w;for(const id of ids){const c=candidates.find(x=>x.id===id);if(!c||requirements(next).some(r=>r.id===id))throw new Error(`No se puede importar ${id}: duplicado o ausente.`);
 next=saveRequirement(next,id,{title:c.title,description:'',acceptance:'',priority:'normal',state:'planned',deliveryIds:[],files:[],tests:[]},undefined,now);
 const history=w.contextHistory?.specification;next={...next,requirements:requirements(next).map(r=>r.id===id?{...r,revisions:r.revisions.map(v=>({...v,source:{text:c.title,documentRevisionId:history?.[history.length-1]?.id??null}}))}:r)};
 }return budget(next,requirements(next));
}
export function sourceStatus(w:Workspace,r:Requirement,parsed?:ReturnType<typeof extractRequirements>):'manual'|'matching'|'changed'|'missing'|'ambiguous'|'unreadable'{
 const v=currentRequirement(r);if(!v.source)return 'manual';try{parsed??=extractRequirements(w.specification);}catch{return 'unreadable';}if(parsed.duplicates.includes(r.id))return 'ambiguous';const c=parsed.candidates.find(x=>x.id===r.id);return !c?'missing':c.title===v.source.text?'matching':'changed';
}
export function requirementReport(w:Workspace){let parsed:ReturnType<typeof extractRequirements>|undefined;try{parsed=extractRequirements(w.specification);}catch{/* Preserve registry export even for invalid source. */}return {schemaVersion:1,meaning:'Estados declarados y vínculos explícitos; no acreditan cobertura ni verificación funcional.',requirements:requirements(w).map(r=>({id:r.id,current:currentRequirement(r),sourceStatus:sourceStatus(w,r,parsed),revisions:r.revisions}))};}
