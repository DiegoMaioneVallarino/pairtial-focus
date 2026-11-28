import { Package, GitBranch, CheckCircle, Clock3 } from 'lucide-react';
import { Link } from 'react-router-dom';
import { useDevelopmentStore } from '../development/development.store';
import { useProjectsStore } from '../projects/projects.store';
import { useLedgerEntries } from '../ledger/ledger';
import { formatDuration } from '../activity/activity.utils';
export function DevelopmentActivity({projectId}:{projectId?:string}){
 const ws=useDevelopmentStore(s=>s.projects);const projects=useProjectsStore(s=>s.projects);const entries=useLedgerEntries();
 const rows=projects.filter(p=>!projectId||p.id===projectId).flatMap(p=>{const w=ws[p.id];return [...(w?.deliveries??[]).flatMap(d=>[{id:d.id,date:d.createdAt,title:`Entrega de ${p.name}`,detail:`${d.version} · ${d.changes.filter(c=>c.kind!=='unchanged').length} cambios`,Icon:Package,path:`/projects/${p.id}`},...(d.verifiedAt?[{id:d.id+':verified',date:d.verifiedAt,title:`Validación de ${p.name}`,detail:`${d.version} · declarada`,Icon:CheckCircle,path:`/projects/${p.id}`}]:[])]),...(w?.commits??[]).map(c=>({id:p.id+c.hash,date:c.date,title:c.subject,detail:`${p.name} · ${c.hash.slice(0,7)}`,Icon:GitBranch,path:`/projects/${p.id}`}))];});
 const all=[...rows,...entries.filter(e=>!projectId||e.projectId===projectId).map(e=>({id:e.id,date:e.endedAt,title:e.title,detail:formatDuration(e.durationSeconds),Icon:Clock3,path:'/activity-explorer'}))].sort((a,b)=>b.date.localeCompare(a.date)).slice(0,projectId?4:3);
 return <section className="sf-card pf-activity"><header className="pf-panel-heading"><h3><Clock3 size={17}/> Actividad reciente</h3></header>{all.length?all.map(({id,date,title,detail,Icon,path})=><Link className="pf-feed-row" key={id} to={path}><span className="pf-feed-icon"><Icon size={17}/></span><div><strong>{title}</strong><small>{detail}</small></div><time title={new Date(date).toLocaleString()}>{new Date(date).toLocaleTimeString('es-MX',{hour:'2-digit',minute:'2-digit'})}</time></Link>):<p className="sf-muted">Tus sesiones, entregas y commits aparecerán aquí.</p>}</section>;
}
