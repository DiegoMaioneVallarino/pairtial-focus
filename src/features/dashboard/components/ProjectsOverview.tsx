import { Link } from 'react-router-dom';
import { Layers } from 'lucide-react';
import { ProjectLogo } from '../../projects/components/ProjectLogo';
import { useProjectsStore } from '../../projects/projects.store';
import { useTasksStore } from '../../tasks/tasks.store';
import { getProjectProgress } from '../../projects/projects.utils';
export function ProjectsOverview(){const projects=useProjectsStore(s=>s.projects);const tasks=useTasksStore(s=>s.tasks);const visible=projects.filter(p=>p.status!=='completed'&&p.status!=='paused').slice(0,3);return <section className="sf-card pf-project-summary"><header className="pf-panel-heading"><h3><Layers size={18}/> Proyectos en curso</h3><Link to="/projects">Ver todos</Link></header>{visible.map(p=>{const progress=getProjectProgress(tasks,p.id);return <Link className="pf-project-mini" key={p.id} to={`/projects/${p.id}`}><div className="pf-mini-icon" style={{color:p.color,background:`${p.color}18`}}><ProjectLogo project={p} size={23}/></div><div><strong>{p.name}</strong><small>{p.description||'Proyecto'}</small></div><div className="pf-mini-progress"><b>{progress.percentage}%</b><div className="pf-track"><i style={{width:`${progress.percentage}%`,background:p.color}}/></div></div></Link>})}{!visible.length&&<Link to="/projects" className="sf-muted">Crea tu primer proyecto.</Link>}</section>}
