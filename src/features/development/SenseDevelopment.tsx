import {useMemo,useState} from 'react';
import {Sparkles,AlertTriangle,ArrowRight,Download,ClipboardCheck,Search} from 'lucide-react';
import {useDevelopmentStore,emptyWorkspace} from './development.store';
import {senseDevelopment,sensePriorities,type SensePriority} from './sense-development';
import type {WorkspaceTab} from './workspace-view';
import {downloadContextFile} from './context-export';
import './sense-development.css';
export function SenseDevelopment({projectId,onOpen}:{projectId:string;onOpen:(tab:WorkspaceTab,deliveryId?:string)=>void}){
 const w=useDevelopmentStore(s=>s.projects[projectId]??emptyWorkspace);
 const report=useMemo(()=>senseDevelopment(w,projectId),[w,projectId]);
 const [filter,setFilter]=useState<SensePriority|'all'>('all'),[query,setQuery]=useState('');
 const filtered=report.findings.filter(f=>(filter==='all'||f.priority===filter)&&`${f.title} ${f.reason} ${f.references.join(' ')}`.toLowerCase().includes(query.toLowerCase()));
 return <section className="sf-card pf-sense-dev"><header className="pf-sense-dev-head"><span className="pf-sense-dev-orb"><Sparkles size={25}/></span><div><h3>Sense Development</h3><p>Inteligencia contextual del proyecto</p></div><button type="button" onClick={()=>downloadContextFile('sense-development.json',new Blob([JSON.stringify(report,null,2)],{type:'application/json'}))}><Download size={16}/> Exportar</button></header>
 <p className="pf-sense-dev-note">Recomendaciones basadas en registros disponibles. No se ejecutan acciones ni se verifica el disco automáticamente.</p>
 {report.unavailable.length>0&&<p role="alert">Análisis parcial: {report.unavailable.join(', ')} no disponible.</p>}
 <div className="pf-sense-dev-counts">{(['blocker','attention','review'] as const).map(p=><button key={p} type="button" data-priority={p} aria-pressed={filter===p} onClick={()=>setFilter(filter===p?'all':p)}><strong>{report.counts[p]}</strong><span>{sensePriorities[p]}</span></button>)}</div>
 <div className="pf-sense-dev-filters"><label><Search size={16}/><input aria-label="Buscar recomendaciones" placeholder="Buscar recomendaciones…" value={query} onChange={e=>setQuery(e.target.value)}/></label><button type="button" onClick={()=>{setFilter('all');setQuery('');}}>Ver todas</button></div>
 {filtered.length?filtered.map(f=><article key={f.id} data-priority={f.priority}><span className="pf-sense-dev-icon">{f.priority==='review'?<ClipboardCheck size={20}/>:<AlertTriangle size={20}/>}</span><div className="pf-sense-dev-body"><small>{sensePriorities[f.priority]}</small><h4>{f.title}</h4><p>{f.reason}</p>{f.references.length>0&&<details><summary>{f.references.length} referencias</summary><ul>{f.references.map((r,i)=><li key={i}>{r}</li>)}</ul></details>}</div><button type="button" onClick={()=>onOpen(f.target,f.deliveryId)}>{f.action}<ArrowRight size={15}/></button></article>):<p>{report.findings.length?'No hay recomendaciones para este filtro.':'No se detectaron recomendaciones en los registros disponibles. Esto no acredita que el proyecto esté libre de problemas.'}</p>}
 </section>;
}
