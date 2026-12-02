import { scopedProjects,scopedRecords,recordedVersion } from '../project-context';
import { Code2, Package, GitBranch, Clock3 } from 'lucide-react';
import { useProjectsStore } from '../../projects/projects.store';
import { useDevelopmentStore } from '../../development/development.store';
import { useLedgerEntries } from '../../ledger/ledger';
import { formatDuration } from '../../activity/activity.utils';
import { inCurrentWeek } from '../../pearl/pearl-data';
export function DailyOverview({projectId}:{projectId?:string}={}){
 const projects=useProjectsStore(s=>s.projects);const workspaces=useDevelopmentStore(s=>s.projects);const entries=useLedgerEntries();
 const selected=scopedProjects(projects,projectId);const version=recordedVersion(projectId?workspaces[projectId]:undefined);
 const work=selected.map(p=>workspaces[p.id]).filter(Boolean);
 const deliveries=work.flatMap(w=>w.deliveries).filter(d=>inCurrentWeek(d.createdAt));
 const commits=new Set(work.flatMap(w=>(w.commits??[]).filter(c=>inCurrentWeek(c.date)).map(c=>c.hash)));
 const hasGit=work.some(w=>w.commits!==undefined);
 const seconds=scopedRecords(entries,projectId).filter(e=>e.category==='project'&&inCurrentWeek(e.endedAt)).reduce((sum,e)=>sum+e.durationSeconds,0);
 const metrics=[{label:projectId?'Versión registrada':'Proyectos activos',value:projectId?version.value:projects.filter(p=>p.status==='active').length,detail:projectId?version.detail:'En desarrollo',Icon:Code2,color:'violet'},{label:'Entregas',value:deliveries.length,detail:'Esta semana',Icon:Package,color:'orange'},{label:'Commits',value:hasGit?commits.size:'—',detail:hasGit?'Esta semana':'Importa historial Git',Icon:GitBranch,color:'violet'},{label:'Tiempo de desarrollo',value:formatDuration(seconds),detail:'Sesiones registradas · semana',Icon:Clock3,color:'orange'}];
 return <div className="pf-metrics">{metrics.map(({label,value,detail,Icon,color})=><section className={`sf-card pf-metric ${color}`} key={label}><div className="pf-metric-icon"><Icon size={26}/></div><div><span>{label}</span><strong className={projectId&&label==='Versión registrada'?'pf-recorded-version':undefined}>{value}</strong><small>{detail}</small></div></section>)}</div>;
}
