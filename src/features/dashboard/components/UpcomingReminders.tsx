import {useProjectsStore} from '../../projects/projects.store';
import {scopedRecords,reminderMatches} from '../project-context';
import { Bell, Plus, CalendarDays } from 'lucide-react';
import { Link } from 'react-router-dom';
import { useCalendarStore } from '../../calendar/calendar.store';
import { useTasksStore } from '../../tasks/tasks.store';
import { toLocalDateKey } from '../../calendar/calendar.utils';
export function UpcomingReminders({projectId}:{projectId?:string}={}){const projects=useProjectsStore(s=>s.projects);const events=useCalendarStore(s=>s.events);const tasks=useTasksStore(s=>s.tasks);const today=toLocalDateKey(new Date());const reminders=[...events.filter(e=>reminderMatches(e,projects,projectId)&&!e.completed&&e.date>=today).map(e=>({id:e.id,title:e.title,date:e.date,time:e.startTime,path:'/calendar'})),...scopedRecords(tasks,projectId).filter(t=>t.status!=='completed'&&t.dueDate&&t.dueDate>=today).map(t=>({id:t.id,title:t.title,date:t.dueDate!,time:'',path:'/tasks'}))].sort((a,b)=>(a.date+a.time).localeCompare(b.date+b.time)).slice(0,2);return <section className="sf-card pf-reminders"><header className="pf-panel-heading"><h3><Bell size={18}/> Recordatorios</h3><Link aria-label="Añadir actividad" to="/calendar"><Plus size={17}/></Link></header>{reminders.map(r=><Link className="pf-reminder-row" key={r.id} to={r.path}><CalendarDays size={17}/><div><strong>{r.title}</strong><small>{r.date===today?'Hoy':r.date}{r.time?` · ${r.time}`:''}</small></div></Link>)}{!reminders.length&&<p className="sf-muted">Sin próximos compromisos.</p>}</section>}
