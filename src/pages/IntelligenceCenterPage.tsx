import {useState} from 'react';
import {BrainCircuit,ShieldCheck,Lock,ChevronRight,Check,Network,Eye,FileCheck,GitBranch,BookOpen,Server,Plug,Cpu} from 'lucide-react';
import {providers,operations,emptyDraft,modelChoice,assignModel,effectiveModel,type ProviderId,type OperationId} from '../features/intelligence/intelligence-draft';
import './ProjectsPage.css';
import '../features/intelligence/intelligence-center.css';
import '../styles/visual-foundation-review.css';
const icons=[BookOpen,Network,Eye,FileCheck,GitBranch];
export function IntelligenceCenterPage(){
 const [provider,setProvider]=useState<ProviderId>('openai');
 const [model,setModel]=useState('');
 const [target,setTarget]=useState<OperationId|'default'>('default');
 const [draft,setDraft]=useState(emptyDraft);
 const [vault,setVault]=useState(false);
 const choice=modelChoice(provider,model);
 const selected=providers.find(p=>p.id===provider)!;
 return <section className="sf-projects-page pf-intelligence" aria-labelledby="intelligence-heading">
  <header className="sf-projects-header"><div><small>PAIR TIAL GLASS · INTELLIGENCE</small><h2 id="intelligence-heading"><BrainCircuit size={28}/> Intelligence Center</h2><p className="sf-muted">Selecciona la inteligencia que comprenderá tus proyectos.</p></div></header>
  <div className="pf-int-notice"><Lock size={18}/><span><strong>Preparación visual · sin conexiones</strong><small>No se realizan solicitudes, no se almacenan claves y los borradores se pierden al salir de esta pantalla.</small></span></div>
  <section className="sf-card pf-int-panel"><h3>Proveedores</h3><div className="pf-int-providers">{providers.map((p,i)=><button type="button" key={p.id} aria-pressed={provider===p.id} onClick={()=>{setProvider(p.id);setModel('');}} className="pf-int-provider"><span className={`pf-int-art pf-int-art-${i}`} aria-hidden="true"><i/><i/><b>{p.id==='local'?<Cpu size={34}/>:p.id==='custom'?<Plug size={34}/>:p.mark}</b></span><strong>{p.name}</strong><small>{p.description}</small><span className="pf-int-state">{provider===p.id?<Check size={14}/>:<ChevronRight size={14}/>} Sin conectar</span></button>)}</div></section>
  <section className="sf-card pf-int-panel"><button className="pf-int-vault" type="button" aria-expanded={vault} onClick={()=>setVault(v=>!v)}><ShieldCheck size={36}/><span><strong>Credential Vault</strong><small>Gestión de credenciales y API keys</small></span><Lock size={20}/><ChevronRight size={20}/></button>{vault&&<div className="pf-int-notice"><Server size={22}/><span><strong>Almacenamiento seguro pendiente · v0.42.1</strong><small>Los campos de credenciales y la prueba de conexión están bloqueados hasta disponer del puente seguro del escritorio. No introduzcas ninguna API key aquí.</small></span></div>}</section>
  <section className="sf-card pf-int-panel"><h3>Asignación de modelos</h3><p className="sf-muted">El modelo general se hereda en cada operación, salvo que elijas uno específico. Solo estás configurando una propuesta temporal.</p><div className="pf-int-assignments"><button type="button" aria-pressed={target==='default'} onClick={()=>setTarget('default')}><BrainCircuit size={24}/><span><strong>Modelo general</strong><small>{draft.defaultModel?`${providers.find(p=>p.id===draft.defaultModel?.provider)?.name} · ${draft.defaultModel.model}`:'Sin seleccionar'}</small></span><ChevronRight size={18}/></button>{operations.map((o,i)=>{const Icon=icons[i];const m=effectiveModel(draft,o.id);return <button type="button" key={o.id} aria-pressed={target===o.id} onClick={()=>setTarget(o.id)}><Icon size={24}/><span><strong>{o.name}</strong><small>{o.description}</small><small>{m?`${providers.find(p=>p.id===m.provider)?.name} · ${m.model} (${draft.overrides[o.id]?'Específico':'General'})`:'Sin seleccionar'}</small></span><ChevronRight size={18}/></button>;})}</div>
  <div className="pf-int-choice"><h4>{target==='default'?'Modelo general':operations.find(o=>o.id===target)?.name}</h4><p>{selected.name} · modelo no comprobado</p><label htmlFor="int-model">Identificador del modelo (no una clave API)</label><input id="int-model" value={model} maxLength={120} autoComplete="off" spellCheck={false} placeholder="Identificador del modelo" onChange={e=>setModel(e.target.value)}/><div className="pf-int-actions"><button type="button" disabled={!choice} onClick={()=>{if(choice){setDraft(d=>assignModel(d,target,choice));setModel('');}}}>Asignar borrador</button><button type="button" onClick={()=>setDraft(d=>assignModel(d,target,null))}>{target==='default'?'Quitar modelo general':'Heredar modelo general'}</button></div><small className="sf-muted">La disponibilidad del modelo se verificará cuando conectemos el proveedor. No pegues secretos.</small></div>
  </section>
 </section>;
}
