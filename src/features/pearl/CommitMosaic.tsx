import { GitBranch, X } from 'lucide-react';
import { Link } from 'react-router-dom';
import { useEffect, useRef, useState } from 'react';
import { useOperationsStatistics } from '../dashboard/use-operations-statistics';
import { formatDuration } from '../activity/activity.utils';
import { formatCalendarDate } from '../calendar/calendar.utils';
import './commit-day.css';

export function CommitMosaic({projectId}:{projectId?:string}={}){
 const stats=useOperationsStatistics(projectId);
 const [selected,setSelected]=useState<string|null>(null),dialog=useRef<HTMLDialogElement>(null);
 const day=selected?stats.days.get(selected):undefined;
 useEffect(()=>{setSelected(null);},[projectId]);
 useEffect(()=>{const el=dialog.current;if(!el)return;if(selected&&!el.open)el.showModal();else if(!selected&&el.open)el.close();},[selected]);
 const gitNote=stats.gitKnown===0?'Sin historial importado':stats.gitKnown<stats.projectCount?'Historial parcial':'Historial registrado';
 return <section className="sf-card pf-commit-card"><header className="pf-panel-heading"><h3><GitBranch size={17}/> Actividad Git</h3><Link to={projectId?`/projects/${encodeURIComponent(projectId)}?tab=git`:'/projects'} title="Consultar o importar historial en el proyecto">12 semanas</Link></header><div className="pt-pearl-commit-mosaic-wrap"><div className="pt-pearl-commit-mosaic" aria-label={`Actividad Git: ${stats.mosaicTotal} commits registrados en 12 semanas. ${gitNote}`}>{Array.from({length:12},(_,i)=><div className="pt-pearl-commit-column" key={i}>{stats.mosaicDates.slice(i*7,i*7+7).map(date=>{const count=stats.days.get(date)?.commits.length??0;const future=date>stats.today;const label=`${date}: ${future?'Futuro':stats.gitKnown?`${count} commits registrados`:'Sin historial Git'}`;return <button type="button" key={date} className="pt-pearl-commit-cell pf-commit-day" data-level={Math.min(4,count)} data-future={future||undefined} aria-label={label} title={label} disabled={future} onClick={()=>setSelected(date)}/>;})}</div>)}</div><div className="pt-pearl-commit-legend"><small title={gitNote}>{stats.gitKnown?`${stats.mosaicTotal} commits${stats.gitKnown<stats.projectCount?' · parcial':''}`:'Sin historial'}</small><span className="pf-mosaic-spacer"/><small>Menos</small>{[0,1,2,3,4].map(n=><span key={n} className="pt-pearl-commit-cell" data-level={n}/>)}<small>Más</small></div></div>
 <dialog ref={dialog} className="pf-commit-day-dialog" onClose={()=>setSelected(null)} aria-labelledby="pf-commit-day-title">
 {selected&&<><header><div><h3 id="pf-commit-day-title">{formatCalendarDate(selected)}</h3><small>{gitNote} · fechas locales</small></div><button type="button" onClick={()=>setSelected(null)} aria-label="Cerrar actividad diaria"><X size={20}/></button></header><div className="pf-commit-day-totals"><div><strong>{stats.gitKnown?day?.commits.length??0:'—'}</strong><small>Commits</small></div><div><strong>{formatDuration(day?.seconds??0)}</strong><small>Tiempo registrado</small></div><div><strong>{day?.deliveries.length??0}</strong><small>Entregas</small></div></div><div className="pf-commit-day-list">
 {day?.commits.map(c=><div key={c.hash}><strong>{c.subject||'Commit sin asunto'}</strong><small>{c.hash.slice(0,7)} · {c.projects.map(p=>p.name).join(', ')}</small></div>)}
 {day?.deliveries.map(d=><Link key={JSON.stringify([d.project.id,d.id])} to={`/projects/${encodeURIComponent(d.project.id)}?tab=develop`} onClick={()=>setSelected(null)}><strong>{d.project.name} · {d.version}</strong><small>Entrega recibida</small></Link>)}
 {day?.sessions.map(s=><div key={s.id}><strong>{s.title}</strong><small>{formatDuration(s.durationSeconds)} · sesión finalizada</small></div>)}
 {!day?.commits.length&&!day?.deliveries.length&&!day?.sessions.length&&<p>No hay actividad registrada para este día.</p>}
 </div><small>Las fechas Git corresponden al autor; el tiempo efectivo se asigna al día de finalización de la sesión.</small></>}
 </dialog></section>;
}
