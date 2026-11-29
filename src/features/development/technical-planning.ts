import type {Workspace} from './development.store';
import {agentReference,agentSessionList,agentStates,agentSessionState} from './agent-development';
import type {AgentSession} from './agent-development';
import {deliveryPath,validateDeliveryPaths} from './path-mapping';
import {excludedPath} from './workspace-policy';
import {isPendingDelivery} from './version-history';
export type PlannedFile={path:string;action:'create'|'modify';purpose:string};
export type PlannedTest={id:string;description:string;expected:string};
export type PlanOption={id:string;title:string;tradeoff:string};
export type PlanDecision={id:string;question:string;options:PlanOption[];recommendedId:string};
export type TechnicalPlan={format:'pairtial-technical-plan';schemaVersion:1;projectId:string;runId:string;fingerprint:string;revision:number;summary:string;specification:string;files:PlannedFile[];tests:PlannedTest[];decisions:PlanDecision[]};
export type PlanApproval={revision:number;planHash:string;approvedAt:string;choices:{decisionId:string;optionId:string}[]};
export type PlanningRecord={plans:TechnicalPlan[];approval?:PlanApproval};
const bytes=(v:unknown)=>new TextEncoder().encode(JSON.stringify(v)).length;
function obj(v:unknown,keys:string[]):Record<string,unknown>{if(!v||typeof v!=='object'||Array.isArray(v)||Object.keys(v).length!==keys.length||!keys.every(k=>Object.hasOwn(v,k)))throw Error('Estructura de propuesta inválida.');return v as Record<string,unknown>;}
function txt(v:unknown,max:number){if(typeof v!=='string'||!v.trim()||new TextEncoder().encode(v).length>max||/[\x00-\x08\x0b\x0c\x0e-\x1f\x7f]/.test(v))throw Error('Texto de propuesta inválido.');return v;}
function id(v:unknown){if(typeof v!=='string'||!(/^[A-Za-z0-9_-]{1,64}$/).test(v))throw Error('Identificador inválido.');return v;}
function arr(v:unknown,max:number,min=0):unknown[]{if(!Array.isArray(v)||v.length>max||v.length<min)throw Error('Cantidad de elementos de propuesta inválida.');return v;}
function unique(values:string[]){if(new Set(values).size!==values.length)throw Error('Identificador o ruta duplicada.');}
export function latestTechnicalPlan(s:AgentSession){return s.planning?.plans.at(-1);}
function sessionFor(w:Workspace,projectId:string,runId:string){const s=agentSessionList(w).find(x=>x.id===runId&&x.projectId===projectId);if(!s||s.planningVersion!==1||!['running'].includes(agentSessionState(s))||agentStates(s).architect!=='completed'||agentStates(s).engineer!=='waiting'||agentStates(s).quality!=='waiting')throw Error('La solicitud no está esperando una estrategia técnica.');return s;}
async function assertReference(w:Workspace,s:AgentSession){if(w.referenceNeedsReview||w.binding?.mode!=='handle'||w.binding.handleId!==s.rootHandleId||w.deliveries.some(isPendingDelivery)||await agentReference(w)!==s.fingerprint)throw Error('La referencia de la propuesta cambió.');}
function save(w:Workspace,s:AgentSession,planning:PlanningRecord):Workspace{const sessions=agentSessionList(w).map(x=>x===s?{...x,planning}:x);if(bytes(sessions)>256*1024)throw Error('Límite de historial de agentes (256 KiB).');return {...w,agentSessions:sessions};}
export async function importTechnicalPlan(w:Workspace,projectId:string,runId:string,raw:unknown):Promise<Workspace>{
 const s=sessionFor(w,projectId,runId);await assertReference(w,s);if(bytes(raw)>64*1024)throw Error('Propuesta demasiado grande (64 KiB).');
 const p=obj(raw,['format','schemaVersion','projectId','runId','fingerprint','revision','summary','specification','files','tests','decisions']);
 if(p.format!=='pairtial-technical-plan'||p.schemaVersion!==1||p.projectId!==projectId||p.runId!==runId||p.fingerprint!==s.fingerprint||typeof p.revision!=='number'||!Number.isSafeInteger(p.revision)||p.revision<1||p.revision>8)throw Error('Identidad, referencia o revisión incompatible.');
 const base=new Set(w.baseline.map(f=>f.path));
 const files=arr(p.files,100,1).map(v=>{const f=obj(v,['path','action','purpose']),path=deliveryPath(txt(f.path,1024)),action=f.action;if(excludedPath(path,w.binding?.exclusions)||!(action==='create'||action==='modify')||(action==='modify')!==base.has(path))throw Error(`Acción o ruta incompatible: ${path}`);return {path,action,purpose:txt(f.purpose,1024)} satisfies PlannedFile;});
 unique(files.map(f=>f.path.toLowerCase()));validateDeliveryPaths(files.map(f=>({path:f.path,size:0,sha256:''})),w.baseline);
 const tests=arr(p.tests,80,1).map(v=>{const t=obj(v,['id','description','expected']);return {id:id(t.id),description:txt(t.description,1024),expected:txt(t.expected,1024)};});unique(tests.map(t=>t.id));
 const decisions=arr(p.decisions,12).map(v=>{const d=obj(v,['id','question','options','recommendedId']);const options=arr(d.options,5,2).map(o=>{const a=obj(o,['id','title','tradeoff']);return {id:id(a.id),title:txt(a.title,256),tradeoff:txt(a.tradeoff,1024)};});unique(options.map(o=>o.id));const recommendedId=id(d.recommendedId);if(!options.some(o=>o.id===recommendedId))throw Error('Recomendación inexistente.');return {id:id(d.id),question:txt(d.question,1024),options,recommendedId};});unique(decisions.map(d=>d.id));
 const plan:TechnicalPlan={format:'pairtial-technical-plan',schemaVersion:1,projectId,runId,fingerprint:s.fingerprint,revision:p.revision,summary:txt(p.summary,1024),specification:txt(p.specification,8192),files,tests,decisions};
 const previous=s.planning?.plans??[],old=previous.find(x=>x.revision===plan.revision);if(old){if(JSON.stringify(old)!==JSON.stringify(plan))throw Error('La revisión ya registrada difiere.');return w;}if(s.planning?.approval||plan.revision!==previous.length+1)throw Error('Revisión no consecutiva o estrategia ya aprobada.');return save(w,s,{plans:[...previous,plan]});
}
export async function technicalPlanHash(plan:TechnicalPlan){return Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(JSON.stringify(plan))))).map(n=>n.toString(16).padStart(2,'0')).join('');}
export async function approveTechnicalPlan(w:Workspace,projectId:string,runId:string,revision:number,selection:Record<string,string>,now=new Date().toISOString()):Promise<Workspace>{
 const s=sessionFor(w,projectId,runId);await assertReference(w,s);const plan=latestTechnicalPlan(s);if(!plan||plan.revision!==revision||s.planning?.approval||!Number.isFinite(Date.parse(now))||Date.parse(now)<Date.parse(s.events.at(-1)?.at??s.createdAt))throw Error('La propuesta no está disponible para aprobación.');
 if(Object.keys(selection).length!==plan.decisions.length)throw Error('Resuelve las decisiones pendientes.');const choices=plan.decisions.map(d=>{const optionId=Object.hasOwn(selection,d.id)?selection[d.id]:undefined;if(!optionId||!d.options.some(o=>o.id===optionId))throw Error('Selección inválida o pendiente.');return {decisionId:d.id,optionId};});
 return save(w,s,{plans:s.planning!.plans,approval:{revision,planHash:await technicalPlanHash(plan),approvedAt:now,choices}});
}
export function buildPlanApproval(s:AgentSession){const approval=s.planning?.approval,plan=latestTechnicalPlan(s);if(!approval||!plan||approval.revision!==plan.revision||s.cancelledAt)throw Error('No existe aprobación vigente de esta estrategia.');return {format:'pairtial-plan-approval',schemaVersion:1,projectId:s.projectId,runId:s.id,fingerprint:s.fingerprint,approval,plan,meaning:'Aprobación humana de estrategia; no acredita código ni autoriza escribir en el workspace de destino. Las rutas son alcance propuesto común a las alternativas.'};}
