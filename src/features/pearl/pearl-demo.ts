import { useGoalsStore } from '../goals/goals.store';
import { DEMO_DEVELOPMENT_GOAL_ID, DEVELOPMENT_GOAL_ID } from './development-journey';
import { useActivityStore } from '../activity/activity.store';
import type { ActivitySession, ActivityCategory } from '../activity/activity.types';
import { useProjectsStore } from '../projects/projects.store';
import { useTasksStore } from '../tasks/tasks.store';
import { useDevelopmentStore } from '../development/development.store';
import { usePlannerStore } from '../planner/planner.store';
import { useSenseStore } from '../sense/sense.store';
import { addDays, getWeekDates, toLocalDateKey } from '../calendar/calendar.utils';

export const DEMO_PREFIX = 'pearl-demo:';
export const DEMO_KEY = 'pairtial-pearl-demo-v1';
const id = (suffix:string) => DEMO_PREFIX + suffix;
export function isDemoId(value:string) { return value.startsWith(DEMO_PREFIX); }
export function hasPearlDemo() { return useProjectsStore.getState().projects.some(p => isDemoId(p.id)) || useActivityStore.getState().sessions.some(s => isDemoId(s.id)) || !!useActivityStore.getState().activeTimer?.demo; }

/** Adds identifiable fixtures without replacing real data. All dates are relative to local today. */
export function loadPearlDemo(now = new Date()) {
  if (hasPearlDemo()) return false;
  const today = toLocalDateKey(now), iso = now.toISOString();
  const projects = [
    {id:id('paix'), name:'Paix.js · Demo', description:'Compilador y herramientas', color:'#466fff'},
    {id:id('loosh'), name:'Loosh Animator · Demo', description:'Motor de animación', color:'#9a50f5'},
    {id:id('shadex'), name:'Shadex · Demo', description:'Laboratorio de shaders', color:'#ff7926'},
  ];
  useProjectsStore.setState(s => ({projects:[...s.projects,...projects.map(p=>({...p,status:'active' as const,goalId:null,dueDate:null,createdAt:iso,completedAt:null}))]}));
  const taskTitles = ['Implementar renderer básico','Probar vista de componentes','Actualizar documentación','Preparar entrega v0.8.3','Revisar feedback de pruebas'];
  useTasksStore.setState(s=>({tasks:[...s.tasks,...taskTitles.map((title,i)=>({id:id('task-'+i),title:`${title} · Demo`,description:'Dato ficticio de diseño',priority:'medium' as const,status:i<3?'completed' as const:'pending' as const,dueDate:today,goalId:null,projectId:projects[i%3].id,subtasks:[],createdAt:iso,completedAt:i<3?iso:null}))]}));
  const sessions:ActivitySession[]=[];
  const categories:ActivityCategory[]=['project','project','learning','routine','project','other','project'];
  const days=getWeekDates(now).filter(d=>d<=today);
  for(let i=0;i<days.length;i++){
    const day=days[i], end=day===today?new Date(now.getTime()-15*60000):new Date(`${day}T16:30:00`);
    const minutes=[38,64,53,76,82,46,32][i];
    sessions.push({id:id('session-'+i),title:`${['Desarrollo de Paix.js','Pruebas de Shadex','Documentación técnica','Revisión de proyecto','Implementación de renderer','Investigación','Refactor de Loosh'][i]} · Demo`,category:categories[i],projectId:projects[i%3].id,goalId:null,startedAt:new Date(end.getTime()-minutes*60000).toISOString(),endedAt:end.toISOString(),durationSeconds:minutes*60,source:'manual'});
  }
  // Multiple categories even at the beginning of the week.
  const extraEnd=new Date(now.getTime()-100*60000);
  sessions.push({id:id('session-extra'),title:'Documentación · Demo',category:'learning',projectId:projects[0].id,goalId:null,startedAt:new Date(extraEnd.getTime()-22*60000).toISOString(),endedAt:extraEnd.toISOString(),durationSeconds:1320,source:'manual'});
  useActivityStore.setState(s=>({sessions:[...s.sessions,...sessions]}));
  for(let p=0;p<projects.length;p++){
    const commits=Array.from({length:84},(_,i)=>addDays(today,-i)).flatMap((day,i)=>{
      const count=(i*7+p*3)%6; if(count===0||i%7===6)return [];
      return Array.from({length:count},(_,j)=>({hash:`${(p+1).toString(16)}${i.toString(16).padStart(3,'0')}${j.toString(16)}`.padEnd(40,'0'),date:day===today?iso:new Date(`${day}T12:00:00`).toISOString(),subject:`Cambio de desarrollo · Demo ${i+1}`}));
    });
    useDevelopmentStore.getState().update(projects[p].id,w=>({...w,commits,deliveries:[{id:id('delivery-'+p),version:'v0.8.3-demo',intention:'Entrega ficticia para revisión visual',archive:'demo.zip',createdAt:iso,changes:[],appliedAt:null,verifiedAt:null,checks:[{name:'Compilación',status:'pending',evidence:''}]}]}));
  }
  if(!useActivityStore.getState().activeTimer&&!useSenseStore.getState().activeSessionId){
    useActivityStore.setState({activeTimer:{title:'Implementar renderer · Demo',projectId:projects[0].id,goalId:null,category:'project',startedAt:new Date(now.getTime()-7*60000).toISOString(),resumedAt:iso,accumulatedSeconds:420,targetMinutes:25,demo:true}});
  }
  return true;
}
export function removePearlDemo(){
  useGoalsStore.setState(s=>({goals:s.goals.filter(g=>g.id!==DEMO_DEVELOPMENT_GOAL_ID),activeGoalId:s.activeGoalId===DEMO_DEVELOPMENT_GOAL_ID?(s.goals.some(g=>g.id===DEVELOPMENT_GOAL_ID)?DEVELOPMENT_GOAL_ID:s.goals.find(g=>g.id!==DEMO_DEVELOPMENT_GOAL_ID)?.id??null):s.activeGoalId}));
  usePlannerStore.setState(s=>({blocks:s.blocks.filter(b=>!(b.source==='task'&&b.sourceId&&isDemoId(b.sourceId)))}));
  useActivityStore.setState(s=>({sessions:s.sessions.filter(x=>!isDemoId(x.id)).map(x=>x.projectId&&isDemoId(x.projectId)?{...x,projectId:null}:x),activeTimer:s.activeTimer?.demo?null:s.activeTimer?.projectId&&isDemoId(s.activeTimer.projectId)?{...s.activeTimer,projectId:null}:s.activeTimer}));
  useTasksStore.setState(s=>({tasks:s.tasks.filter(t=>!isDemoId(t.id)).map(t=>t.projectId&&isDemoId(t.projectId)?{...t,projectId:null}:t)}));
  useProjectsStore.setState(s=>({projects:s.projects.filter(p=>!isDemoId(p.id))}));
  useDevelopmentStore.setState(s=>({projects:Object.fromEntries(Object.entries(s.projects).filter(([key])=>!isDemoId(key)))}));
}
