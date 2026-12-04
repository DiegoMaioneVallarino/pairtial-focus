import {useState} from 'react';
import {Link} from 'react-router-dom';
import {ArrowRight, CheckCircle, Circle, Lock, ClipboardList, Palette, FolderTree, Route} from 'lucide-react';
import {useGoalsStore} from '../goals/goals.store';
import {useProjectsStore} from '../projects/projects.store';
import {useDevelopmentStore} from './development.store';
import {resolveRoadmapStages, uniqueGoalProject} from '../goals/project-roadmap';
import type {WorkspaceTab} from './workspace-view';
import './ProjectRoadmapOverview.css';
export function ProjectRoadmapOverview({projectId,onOpen}:{projectId:string;onOpen:(tab:WorkspaceTab)=>void}){
 const projects=useProjectsStore(s=>s.projects),goals=useGoalsStore(s=>s.goals),workspaces=useDevelopmentStore(s=>s.projects);
 const project=projects.find(p=>p.id===projectId),goal=goals.find(g=>g.id===project?.goalId);
 const stages=goal&&uniqueGoalProject(goal.id,projects)===projectId?resolveRoadmapStages(goal,projects,workspaces):[];
 const [selected,setSelected]=useState<string>();
 const active=stages.find(s=>s.id===selected)??stages.find(s=>s.status==='available')??stages.at(-1);
 const completed=stages.filter(s=>s.status==='completed').length;
 return <section className="sf-card pf-project-roadmap" aria-label="Roadmap del proyecto">
 <header><div><small>PROJECT ROADMAP</small><h3>{stages.length?goal?.title:'Roadmap del proyecto'}</h3></div><Route size={25}/></header>
 <div className="pf-project-roadmap-body"><div className="pf-project-roadmap-main">
 {stages.length>0?<><div className="pf-project-roadmap-track" aria-label="Capítulos de desarrollo">{stages.map(s=><button key={s.id} type="button" data-status={s.status} aria-pressed={active?.id===s.id} onClick={()=>setSelected(s.id)} title={s.title}><span className="pf-project-roadmap-node">{s.status==='completed'?<CheckCircle size={23}/>:s.status==='locked'?<Lock size={17}/>:<Circle size={23}/>}</span><strong>{s.title}</strong><small>{s.deliveryBinding?.version??'Hito manual'}</small></button>)}</div>{active&&<div className="pf-project-roadmap-detail"><strong>{active.title}</strong><small>{active.status==='completed'?'Completado':active.status==='available'?'Disponible':'Bloqueado'}</small><p>{active.description||'Sin descripción del capítulo.'}</p></div>}</>:<div className="pf-project-roadmap-empty"><Route size={28}/><p>{goal?'No hay capítulos exclusivos registrados para este proyecto.':'Todavía no hay un roadmap vinculado al proyecto.'}</p><Link to={`/goals?project=${encodeURIComponent(projectId)}`}>Consultar objetivos <ArrowRight size={15}/></Link></div>}
 <div className="pf-project-roadmap-shortcuts">{([{label:'N-Feature List',Icon:ClipboardList,tab:'specs'},{label:'Visual Alignments',Icon:Palette,tab:'style'},{label:'File List',Icon:FolderTree,tab:'files'}] as const).map(({label,Icon,tab})=><button type="button" key={label} onClick={()=>onOpen(tab)}><Icon size={26}/><strong>{label}</strong><small>{tab==='files'?'Inventario disponible':'Superficie en preparación'}</small></button>)}</div>
 <button type="button" className="pf-project-roadmap-log" onClick={()=>onOpen('specs')}><ClipboardList size={18}/> Checklist Log <small>En preparación</small><ArrowRight size={17}/></button>
 </div><aside className="pf-project-roadmap-progress"><small>CAPÍTULOS</small><strong>{stages.length?`${completed}/${stages.length}`:'—'}</strong><div role="progressbar" aria-label="Capítulos completados" aria-valuemin={0} aria-valuemax={stages.length||1} aria-valuenow={completed}><span style={{height:`${stages.length?completed/stages.length*100:0}%`}}/></div><small>{stages.length?`${Math.round(completed/stages.length*100)}% completado`:'Sin roadmap'}</small></aside></div>
 <footer>Vista del roadmap de objetivos existente. Build Roadmap y Checklist Log del Project DNA aún no están conectados.</footer>
 </section>;
}
