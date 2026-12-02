import {useState,useCallback} from 'react';
import {useNavigate} from 'react-router-dom';
import {ArrowLeft,FlaskConical,Monitor,Camera} from 'lucide-react';
import {ApplicationViewer} from './ApplicationViewer';
import {useDevelopmentStore} from './development.store';
import {useProjectsStore} from '../projects/projects.store';
import {automaticTarget} from './automatic-tests';
import {initialViewerTarget} from '../projects/creation-entry';
import {latestAppliedDelivery} from './version-history';
import {desktopBridge} from '../desktop/bridge';
import {experimentVariants} from './experiment-domain';
import './parallel-experiments.css';
export function ParallelExperiments({projectId,slotId,onBack}:{projectId:string;slotId:string;onBack:()=>void}){
 const projects=useProjectsStore(s=>s.projects),workspaces=useDevelopmentStore(s=>s.projects),navigate=useNavigate();
 const variants=experimentVariants(projectId,slotId,projects,workspaces);
 const [pair,setPair]=useState<string[]>([]),[layout,setLayout]=useState('both'),[captureRequest,setCaptureRequest]=useState(0),[readyA,setReadyA]=useState(false),[readyB,setReadyB]=useState(false);
 const availabilityA=useCallback((ready:boolean)=>setReadyA(ready),[]),availabilityB=useCallback((ready:boolean)=>setReadyB(ready),[]);
 const selected=pair.map(id=>variants.find(v=>v.id===id)).filter(v=>v!==undefined);
 const toggle=(id:string)=>{setLayout('both');setPair(old=>old.includes(id)?old.filter(x=>x!==id):old.length<2?[...old,id]:old);};
 return <section className="pf-creative-stage pf-parallel"><button className="pf-ws-link" onClick={onBack}><ArrowLeft size={18}/> Experiment Lab</button><header><FlaskConical size={28}/><h2>Parallel Experiments</h2></header><p>Selecciona dos variantes del mismo estado. Cada una conserva su propio proceso y capturas.</p><div className="pf-creative-strip">{variants.map(v=><button className="pf-creative-build" key={v.id} aria-pressed={pair.includes(v.id)} disabled={pair.length===2&&!pair.includes(v.id)} onClick={()=>toggle(v.id)}><Monitor size={24}/><strong>{v.name}</strong></button>)}</div>{selected.length===2&&<><div className="pf-creative-actions">{['both',...pair].map(id=><button key={id} className="pf-creative-tool" aria-pressed={layout===id} onClick={()=>setLayout(id)}>{id==='both'?'Ambas':projects.find(p=>p.id===id)?.name}</button>)}</div><div className="pf-parallel-grid" data-layout={layout==='both'?'both':'single'}>{selected.map((v,i)=>{const w=workspaces[v.id],handle=w.binding?.handleId,d=latestAppliedDelivery(w.deliveries);let ready=false;try{if(handle&&desktopBridge()){if(d)ready=automaticTarget(w,d.id).handle===handle;else ready=initialViewerTarget(w,handle);}}catch{/* stale reference */}return <article key={v.id} hidden={layout!=='both'&&layout!==v.id}><h3>{v.name}</h3>{ready&&handle?<ApplicationViewer key={`${handle}:${d?.id??'initial'}`} projectId={v.id} deliveryId={d?.id??null} handle={handle} parallel captureRequest={captureRequest} onCaptureAvailability={i===0?availabilityA:availabilityB} visible={layout==='both'||layout===v.id} onCapture={()=>{}} onClose={onBack}/>:<p>Prepara una referencia válida en el Workspace de esta variante.</p>}<button className="pf-ws-link" onClick={()=>navigate(`/projects/${v.id}`)}>Abrir Workspace y evaluar</button></article>;})}</div><button className="pf-ws-primary" disabled={layout!=='both'||!readyA||!readyB} onClick={()=>setCaptureRequest(n=>n+1)}><Camera size={24}/> Capturar ambas</button></>}<small>Requiere comandos Vite autorizados con puertos diferentes y --strictPort. Máximo dos procesos; modo servidor persistente opcional; comandos temporales hasta 120 s. Detén ambos antes de evaluar o modificar archivos. Salir no detiene procesos.</small></section>;
}
