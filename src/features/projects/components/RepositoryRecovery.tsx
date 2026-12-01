import {useEffect,useState} from 'react';
import {useNavigate} from 'react-router-dom';
import {Folder,RefreshCw,AlertCircle,FolderGit2} from 'lucide-react';
import {agentConnection,agentHandleId,connectDesktopAgent,refreshAgentRoots,type AgentRoot} from '../../development/local-agent';
import {desktopBridge} from '../../desktop/bridge';
import {useDevelopmentStore} from '../../development/development.store';
import {useProjectsStore} from '../projects.store';
import {repositoryCatalog} from '../repository-catalog';
import './RepositoryRecovery.css';
export function RepositoryRecovery({onRecover,disabled}:{onRecover:(root:AgentRoot)=>void;disabled:boolean}){
 const [session,setSession]=useState(agentConnection),[busy,setBusy]=useState(false),[error,setError]=useState('');
 const projects=useProjectsStore(s=>s.projects),workspaces=useDevelopmentStore(s=>s.projects),navigate=useNavigate();
 const catalog=repositoryCatalog(session?.roots??[],projects.map(p=>p.id),workspaces,!!session?.managed&&!error);
 const desktop=!!desktopBridge();
 useEffect(()=>{let live=true;if(!agentConnection()?.managed)return;setBusy(true);void refreshAgentRoots().then(s=>{if(live){setSession(s);setError('');}},e=>{if(live)setError(e instanceof Error?e.message:String(e));}).finally(()=>{if(live)setBusy(false);});return()=>{live=false;};},[]);
 async function refresh(){setBusy(true);setError('');try{if(desktop&&!agentConnection())await connectDesktopAgent();setSession(await refreshAgentRoots());}catch(e){setError(e instanceof Error?e.message:String(e));}finally{setBusy(false);}}
 async function restore(root:AgentRoot,id:string){setBusy(true);setError('');try{const fresh=await refreshAgentRoots();setSession(fresh);const current=repositoryCatalog(fresh.roots,useProjectsStore.getState().projects.map(p=>p.id),useDevelopmentStore.getState().projects,true);if(!current.orphans.some(o=>o.projectId===id&&o.root.id===root.id)||useDevelopmentStore.getState().projects[id]?.binding?.handleId!==agentHandleId(root.id))throw Error('El repositorio cambió. Actualiza la biblioteca.');useProjectsStore.getState().recoverProject(id,root.name);navigate(`/projects/${id}`);}catch(e){setError(e instanceof Error?e.message:String(e));}finally{setBusy(false);}}
 if(!desktop&&!session?.managed)return null;
 const issues=catalog.unregistered.length+catalog.orphans.length+catalog.conflicts.length+catalog.missing.length;
 return <section className="sf-card pf-repository-recovery"><header><FolderGit2 size={23}/><div><strong>Tu biblioteca local</strong><small>{busy?'Comprobando tus proyectos…':error?'No se pudo actualizar la biblioteca':session?.managed?issues?`${issues} proyecto(s) requieren atención`:'Tus repositorios están localizados':'Motor local no disponible'}</small></div><button disabled={busy||disabled} onClick={()=>void refresh()} aria-label="Actualizar biblioteca"><RefreshCw size={17}/></button></header>
 {error&&<p role="alert"><AlertCircle size={16}/>{error} No se modificaron tus fichas.</p>}
 {catalog.unregistered.map(r=><div className="pf-repository-row" key={r.id}><Folder size={19}/><div><strong>{r.name}</strong><small>Proyecto encontrado en tu computadora</small></div><button disabled={busy||disabled} onClick={()=>onRecover(r)}>Recuperar</button></div>)}
 {catalog.orphans.map(({root,projectId})=><div className="pf-repository-row" key={root.id}><Folder size={19}/><div><strong>{root.name}</strong><small>Historial existente, ficha ausente</small></div><button disabled={busy||disabled} onClick={()=>void restore(root,projectId)}>Recuperar historial</button></div>)}
 {catalog.missing.map(id=><div className="pf-repository-row" key={id}><AlertCircle size={19}/><div><strong>{projects.find(p=>p.id===id)?.name}</strong><small>Carpeta no localizada o identidad modificada. Tu historial se conserva.</small></div><button disabled={disabled} onClick={()=>navigate(`/projects/${id}`)}>Abrir ficha</button></div>)}
 {catalog.conflicts.map(({root})=><div className="pf-repository-row" key={root.id}><AlertCircle size={19}/><div><strong>{root.name}</strong><small>Más de una ficha vinculada. No se reasignará automáticamente.</small></div></div>)}
 </section>;
}
