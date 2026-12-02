import { recordedVersion } from '../project-context';
import { Code2, Package, GitBranch, Clock3 } from 'lucide-react';
import { useProjectsStore } from '../../projects/projects.store';
import { useDevelopmentStore } from '../../development/development.store';
import {useOperationsStatistics} from '../use-operations-statistics';
import { formatDuration } from '../../activity/activity.utils';
export function DailyOverview({projectId}:{projectId?:string}={}){
 const projects=useProjectsStore(s=>s.projects);const workspaces=useDevelopmentStore(s=>s.projects);const stats=useOperationsStatistics(projectId);
 const version=recordedVersion(projectId?workspaces[projectId]:undefined);
 const hasGit=stats.gitKnown>0;
 const metrics=[{label:projectId?'Versión registrada':'Proyectos activos',value:projectId?version.value:projects.filter(p=>p.status==='active').length,detail:projectId?version.detail:'En desarrollo',Icon:Code2,color:'violet'},{label:'Entregas',value:stats.weekDeliveries,detail:'Esta semana',Icon:Package,color:'orange'},{label:'Commits',value:hasGit?stats.weekCommits:'—',detail:hasGit?(stats.gitKnown<stats.projectCount?'Semana · historial parcial':'Esta semana'):'Importa historial Git',Icon:GitBranch,color:'violet'},{label:'Tiempo de desarrollo',value:formatDuration(stats.developmentSeconds),detail:'Sesiones registradas · semana',Icon:Clock3,color:'orange'}];
 return <div className="pf-metrics">{metrics.map(({label,value,detail,Icon,color})=><section className={`sf-card pf-metric ${color}`} key={label}><div className="pf-metric-icon"><Icon size={26}/></div><div><span>{label}</span><strong className={projectId&&label==='Versión registrada'?'pf-recorded-version':undefined}>{value}</strong><small>{detail}</small></div></section>)}</div>;
}
