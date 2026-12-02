import type {Project} from '../projects/projects.types';
import type {Workspace} from '../development/development.store';
export const operationsContextKey='pairtial-operations-context-v1';
export function resolveProjectId(projects:readonly Pick<Project,'id'>[],id:string|null):string|null{return id&&projects.some(p=>p.id===id)?id:null;}
export function scopedProjects<T extends {id:string}>(rows:readonly T[],id?:string|null):T[]{return id?rows.filter(p=>p.id===id):[...rows];}
export function scopedRecords<T extends {projectId?:string|null}>(rows:readonly T[],id?:string|null):T[]{return id?rows.filter(r=>r.projectId===id):[...rows];}
// Calendar has no projectId; only a unique, explicit project-goal link is unambiguous.
export function reminderMatches(event:{goalId:string|null;category:string},projects:readonly Pick<Project,'id'|'goalId'>[],id?:string|null){if(!id)return true;const p=projects.find(p=>p.id===id);return !!p?.goalId&&event.category==='project'&&event.goalId===p.goalId&&projects.filter(q=>q.goalId===p.goalId).length===1;}
export function recordedVersion(w?:Workspace){if(w?.referenceNeedsReview)return {value:'Por revisar',detail:'Referencia pendiente'};const applied=w?.deliveries.filter(d=>d.appliedAt&&!d.abandonedAt).at(-1);if(w?.lastRestore&&(!applied?.appliedAt||w.lastRestore.verifiedAt>=applied.appliedAt))return {value:'Restaurada',detail:'Consultar historial'};return {value:applied?.version??'—',detail:applied?'Última aplicación registrada':'Sin aplicación registrada'};}

export function readOperationsPreference(storage:Pick<Storage,'getItem'>):string|null{try{return storage.getItem(operationsContextKey)||null;}catch{return null;}}
export function writeOperationsPreference(storage:Pick<Storage,'setItem'|'removeItem'>,id:string|null):void{try{if(id)storage.setItem(operationsContextKey,id);else storage.removeItem(operationsContextKey);}catch{/* a UI preference must never prevent access to project data */}}
