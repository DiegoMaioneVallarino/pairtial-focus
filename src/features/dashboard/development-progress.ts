import type {Goal} from '../goals/goals.types';
import type {Delivery,Workspace} from '../development/development.store';
import type {Project} from '../projects/projects.types';
import type {ActivitySession} from '../activity/activity.types';
import {approvedAt} from '../goals/project-roadmap';
import {versionKey} from '../development/version-history';
import {addDays,toLocalDateKey} from '../calendar/calendar.utils';
export function developmentStreak(entries:readonly ActivitySession[],projects:readonly Pick<Project,'id'>[],workspaces:Readonly<Record<string,Workspace>>,projectId?:string,now=new Date()){
 const valid=(x?:string|null)=>!!x&&Number.isFinite(Date.parse(x))&&Date.parse(x)<=now.getTime();const dates=new Set<string>();const add=(x?:string|null)=>{if(x&&valid(x))dates.add(toLocalDateKey(new Date(x)));};
 for(const e of entries)if(e.category==='project'&&Number.isFinite(e.durationSeconds)&&e.durationSeconds>0&&(!projectId||e.projectId===projectId))add(e.endedAt);
 for(const p of projects){if(projectId&&p.id!==projectId)continue;const w=workspaces[p.id];for(const d of w?.deliveries??[]){add(d.appliedAt);add(approvedAt(d));}for(const c of w?.commits??[])add(c.date);}
 const today=toLocalDateKey(now);let cursor=dates.has(today)?today:addDays(today,-1),count=0;while(dates.has(cursor)){count++;cursor=addDays(cursor,-1);}return {dates,count};
}
type FocusDelivery=Delivery&{project:string;projectId:string};
export function developmentFocus(goal:Goal|undefined,deliveries:readonly FocusDelivery[],projectId?:string){
 const stage=goal?.stages.find(s=>s.status==='available');
 const binding=stage?.deliveryBinding&&(!projectId||stage.deliveryBinding.projectId===projectId)?stage.deliveryBinding:undefined;
 const latest=new Map<string,FocusDelivery>();for(const d of deliveries){if(d.abandonedAt||(projectId&&d.projectId!==projectId))continue;const key=JSON.stringify([d.projectId,versionKey(d.version)]);const previous=latest.get(key);if(!previous||d.createdAt>=previous.createdAt)latest.set(key,d);}const candidates=[...latest.values()].filter(d=>!approvedAt(d));
 const next=(binding?candidates.filter(d=>d.projectId===binding.projectId&&versionKey(d.version)===versionKey(binding.version)):projectId&&stage?[]:candidates).slice().sort((a,b)=>b.createdAt.localeCompare(a.createdAt))[0];
 const goalProgress=goal?.stages.length?Math.round(goal.stages.filter(s=>s.status==='completed').length/goal.stages.length*100):0;
 const pct=next?Math.round(next.checks.filter(c=>c.status==='passed'&&c.evidence.trim()).length/Math.max(1,next.checks.length)*100):binding?0:goalProgress;
 if(next)return {title:stage&&binding?`${stage.title} · ${next.version}`:`${next.project} · ${next.version}`,pct,detail:!next.appliedAt?'Entrega pendiente de aplicación':!next.checks.length?'Validación pendiente · sin pruebas registradas':'Pruebas satisfactorias de la entrega',path:`/projects/${encodeURIComponent(next.projectId)}?tab=${next.appliedAt?'tests':'develop'}`};
 if(binding)return {title:`${stage?.title??"Hito"} · ${binding.version}`,pct,detail:'Esperando entrega y validación de este hito',path:`/goals?project=${encodeURIComponent(binding.projectId)}`};
 return {title:stage?.title??(goal?.stages.length&&goalProgress===100?'¡Camino completado!':'Elige tu próximo objetivo'),pct,detail:'Progreso del objetivo',path:projectId?`/goals?project=${encodeURIComponent(projectId)}`:'/goals'};
}
