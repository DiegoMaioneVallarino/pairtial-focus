import { GitBranch } from 'lucide-react';
import { Link } from 'react-router-dom';
import { useDevelopmentStore } from '../development/development.store';
import { useProjectsStore } from '../projects/projects.store';
import { addDays, getWeekDates, toLocalDateKey } from '../calendar/calendar.utils';

export function CommitMosaic({projectId}:{projectId?:string}={}){
 const projects=useProjectsStore(s=>s.projects), work=useDevelopmentStore(s=>s.projects);
 const today=toLocalDateKey(new Date()), monday=getWeekDates()[0];
 const dates=Array.from({length:84},(_,i)=>addDays(monday,i-77));
 const counts=new Map<string,number>(), seen=new Set<string>();
 for(const p of projects.filter(p=>!projectId||p.id===projectId)) for(const c of work[p.id]?.commits??[]){if(seen.has(c.hash))continue;seen.add(c.hash);const day=toLocalDateKey(new Date(c.date));counts.set(day,(counts.get(day)??0)+1);}
 const total=dates.reduce((n,d)=>n+(d<=today?(counts.get(d)??0):0),0);
 return <section className="sf-card pf-commit-card"><header className="pf-panel-heading"><h3><GitBranch size={17}/> Actividad Git</h3><Link to={projectId?`/projects/${encodeURIComponent(projectId)}?tab=git`:'/projects'} title="Importar historial en el proyecto">12 semanas</Link></header><div className="pt-pearl-commit-mosaic-wrap"><div className="pt-pearl-commit-mosaic" aria-label={`Actividad Git: ${total} commits en 12 semanas`}>{Array.from({length:12},(_,i)=><div className="pt-pearl-commit-column" key={i}>{dates.slice(i*7,i*7+7).map(day=><span key={day} className="pt-pearl-commit-cell" data-level={Math.min(4,counts.get(day)??0)} data-future={day>today||undefined} title={`${day}: ${day>today?'Futuro':`${counts.get(day)??0} commits`}`}/>)}</div>)}</div><div className="pt-pearl-commit-legend"><small>{total} commits</small><span className="pf-mosaic-spacer"/><small>Menos</small>{[0,1,2,3,4].map(n=><span key={n} className="pt-pearl-commit-cell" data-level={n}/>)}<small>Más</small></div></div></section>;
}
