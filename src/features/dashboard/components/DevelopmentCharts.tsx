import {scopedRecords,scopedProjects} from '../project-context';
import { useLedgerEntries } from '../../ledger/ledger';
import { useProjectsStore } from '../../projects/projects.store';
import { useDevelopmentStore } from '../../development/development.store';
import { formatDuration } from '../../activity/activity.utils';
import { useResolvedGoal } from '../../goals/use-roadmap';
import {developmentFocus} from '../development-progress';
import { Link } from 'react-router-dom';
import { PearlArt } from '../../pearl/PearlArt';
import { ChartNoAxesCombined, PieChart, Target } from 'lucide-react';
import { getWeekDates, toLocalDateKey } from '../../calendar/calendar.utils';
export function DevelopmentCharts({projectId}:{projectId?:string}={}){
 const goal=useResolvedGoal(projectId);
 const entries=useLedgerEntries(); const projects=useProjectsStore(s=>s.projects); const workspaces=useDevelopmentStore(s=>s.projects);
 const days=getWeekDates(new Date()); const week=scopedRecords(entries,projectId).filter(e=>days.includes(toLocalDateKey(new Date(e.endedAt))));
 const totals=days.map(d=>week.filter(e=>toLocalDateKey(new Date(e.endedAt))===d).reduce((a,e)=>a+e.durationSeconds,0));
 const total=totals.reduce((a,b)=>a+b,0); const groups=['project','learning','exercise','routine','other'] as const;
 const labels=['Proyectos','Aprendizaje','Ejercicio','Rutina','Otros']; const colors=['#9555f5','#ff914d','#ed82b5','#a5a2f7','#c8b6e6']; const highlights=['#cf9aff','#ffc27e','#ffc3df','#d1d3ff','#eee1ff'];
 let offset=0; const parts=groups.map((g,i)=>{const value=week.filter(e=>e.category===g).reduce((a,e)=>a+e.durationSeconds,0);const start=offset;offset+=total?value/total*100:0;return {value,start,end:offset,color:colors[i],highlight:highlights[i],label:labels[i]};});
 const deliveries=scopedProjects(projects,projectId).flatMap(p=>(workspaces[p.id]?.deliveries??[]).map(d=>({...d,project:p.name,projectId:p.id})));const focus=developmentFocus(goal,deliveries,projectId);
 return <><section className="sf-card pf-chart"><h3><ChartNoAxesCombined size={18}/> Actividad de la semana</h3><div className="pf-bars pt-pearl-chart">{totals.map((n,i)=><div key={days[i]}><span title={formatDuration(n)} style={{height:`${n?Math.max(5,n/Math.max(...totals,1)*100):0}%`,background:days[i]===toLocalDateKey(new Date())?'linear-gradient(#ffb65f,#ff721d)':undefined}}/><small>{['Lun','Mar','Mié','Jue','Vie','Sáb','Dom'][i]}</small></div>)}</div></section><section className="sf-card pf-chart"><h3><PieChart size={18}/> Distribución del tiempo</h3><div className="pf-distribution"><div className="pf-ring pt-pearl-donut" style={{background:total?`conic-gradient(from -35deg, ${parts.filter(p=>p.value).map(p=>`${p.highlight} ${p.start}%, ${p.color} ${p.end}%`).join(',')})`:'#e9e5f2'}}><strong>{formatDuration(total)}</strong></div><div>{parts.map(p=><p key={p.label}><i style={{background:p.color}}/>{p.label} <b>{total?Math.round(p.value/total*100):0}%</b></p>)}</div></div></section><section className="sf-card pf-chart pf-next"><PearlArt color="#dbabff"/><h3><Target size={18}/> Enfoque de hoy</h3><h2>{focus.title}</h2><div className="pf-goal-progress"><div className="pf-track"><i style={{width:`${focus.pct}%`}}/></div><b>{focus.pct}%</b></div><Link to={focus.path}>{focus.detail}</Link></section></>;
}
