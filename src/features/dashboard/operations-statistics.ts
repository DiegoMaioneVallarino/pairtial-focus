import type {ActivitySession, ActivityCategory} from '../activity/activity.types';
import type {Workspace, Delivery} from '../development/development.store';
import type {GitCommit} from '../pearl/pearl-data';
import {addDays,getWeekDates,toLocalDateKey} from '../calendar/calendar.utils';
export const activityCategories: readonly ActivityCategory[]=['project','learning','exercise','routine','other'];
type ProjectRef={id:string;name:string};
export type ScopedCommit=GitCommit & {projects:ProjectRef[]};
export type ScopedDelivery=Delivery & {project:ProjectRef};
export function operationsStatistics(entries:readonly ActivitySession[],projects:readonly ProjectRef[],work:Readonly<Record<string,Workspace>>,projectId?:string,now=new Date()){
 const today=toLocalDateKey(now), weekDates=getWeekDates(now), weekStart=weekDates[0];
 const mosaicDates=Array.from({length:84},(_,i)=>addDays(weekStart,i-77));
 const valid=(date:string)=>Number.isFinite(Date.parse(date))&&Date.parse(date)<=now.getTime();
 const day=(date:string)=>toLocalDateKey(new Date(date));
 const scope=projects.filter(p=>!projectId||p.id===projectId);
 const commitMap=new Map<string,ScopedCommit>(), deliveryMap=new Map<string,ScopedDelivery>(), sessionMap=new Map<string,ActivitySession>();
 for(const p of scope){
  const w=work[p.id];
  for(const c of w?.commits??[]){
   if(!/^(?:[0-9a-f]{40}|[0-9a-f]{64})$/i.test(c.hash)||!valid(c.date))continue;
   const key=c.hash.toLowerCase(), old=commitMap.get(key);
   if(old){if(!old.projects.some(q=>q.id===p.id))old.projects.push(p);continue;}
   commitMap.set(key,{...c,hash:key,projects:[p]});
  }
  for(const d of w?.deliveries??[]){if(!d.id||!valid(d.createdAt))continue;const key=JSON.stringify([p.id,d.id]);if(!deliveryMap.has(key))deliveryMap.set(key,{...d,project:p});}
 }
 for(const e of entries){if(!e.id||(projectId&&e.projectId!==projectId)||!valid(e.endedAt)||!Number.isFinite(e.durationSeconds)||e.durationSeconds<=0||!activityCategories.includes(e.category))continue;if(!sessionMap.has(e.id))sessionMap.set(e.id,e);}
 const commits=[...commitMap.values()].sort((a,b)=>Date.parse(b.date)-Date.parse(a.date));
 const deliveries=[...deliveryMap.values()].sort((a,b)=>Date.parse(b.createdAt)-Date.parse(a.createdAt));
 const sessions=[...sessionMap.values()].sort((a,b)=>Date.parse(b.endedAt)-Date.parse(a.endedAt));
 const days=new Map<string,{commits:ScopedCommit[];deliveries:ScopedDelivery[];sessions:ActivitySession[];seconds:number;developmentSeconds:number}>();
 function bucket(key:string){let d=days.get(key);if(!d){d={commits:[],deliveries:[],sessions:[],seconds:0,developmentSeconds:0};days.set(key,d);}return d;}
 for(const c of commits)bucket(day(c.date)).commits.push(c);
 for(const d of deliveries)bucket(day(d.createdAt)).deliveries.push(d);
 for(const s of sessions){const b=bucket(day(s.endedAt));b.sessions.push(s);b.seconds+=s.durationSeconds;if(s.category==='project')b.developmentSeconds+=s.durationSeconds;}
 const week=weekDates.map(date=>({date,...bucket(date)}));
 const weekSessions=week.flatMap(d=>d.sessions);
 const totalSeconds=week.reduce((sum,d)=>sum+d.seconds,0);
 const categorySeconds=activityCategories.map(category=>weekSessions.filter(s=>s.category===category).reduce((sum,s)=>sum+s.durationSeconds,0));
 // Largest remainder: displayed percentages always sum to 100 when time exists.
 const raw=categorySeconds.map(v=>totalSeconds?v/totalSeconds*100:0), percentages=raw.map(Math.floor);
 if(totalSeconds){const order=raw.map((v,i)=>({i,remainder:v-percentages[i]})).sort((a,b)=>b.remainder-a.remainder||a.i-b.i);for(let n=100-percentages.reduce((a,b)=>a+b,0),i=0;n>0;n--,i++)percentages[order[i].i]++;}
 const gitKnown=scope.filter(p=>work[p.id]?.commits!==undefined).length;
 return {today,weekDates,mosaicDates,week,days,commits,deliveries,sessions,categorySeconds,percentages,totalSeconds,developmentSeconds:week.reduce((n,d)=>n+d.developmentSeconds,0),weekCommits:week.reduce((n,d)=>n+d.commits.length,0),weekDeliveries:week.reduce((n,d)=>n+d.deliveries.length,0),mosaicTotal:mosaicDates.reduce((n,d)=>n+(days.get(d)?.commits.length??0),0),gitKnown,projectCount:scope.length};
}
export type OperationsStatistics=ReturnType<typeof operationsStatistics>;
