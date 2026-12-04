import type {ReactNode} from 'react';
import {Camera,ClipboardList,Monitor,CheckCircle,Clock,XCircle,ArrowRight} from 'lucide-react';
import type {Delivery} from './development.store';
import {humanReview} from './human-build-verifier';
import './human-build-verifier.css';
import {ManualReviewControls} from './ManualReviewControls';
const labels={pending:'Pendiente',passed:'Correcta registrada',failed:'Fallida registrada'};
export function HumanBuildVerifier({projectId,delivery,current,live,children,onTests}:{projectId:string;delivery?:Delivery;current:boolean;live:boolean;children:ReactNode;onTests?:()=>void}){
 const criteria=humanReview(delivery);
 return <section className="pf-human-verifier" aria-label="Verificación humana">
  <header className="pf-human-heading"><div><small>HUMAN BUILD VERIFIER</small><h3>Verificación humana</h3><p>{delivery?`${delivery.version} · ${current?'Referencia actual':'Entrega histórica o pendiente'}`:'Referencia inicial · sin entrega registrada'}</p></div><span><Monitor size={17}/>{live?'Visor abierto':'Vista de referencia'}</span></header>
  <div className="pf-human-layout"><div className="pf-human-view">{children}</div>
   <aside className="pf-human-checklist"><header><ClipboardList size={23}/><div><h4>Checklist de revisión</h4><small>Criterios manuales registrados</small></div></header>
    {criteria.length? <><p>{criteria.filter(c=>c.status==='passed').length}/{criteria.length} resultados correctos registrados</p><div className="pf-human-criteria">{criteria.map(c=><details key={c.id}><summary>{c.status==='passed'?<CheckCircle size={17}/>:c.status==='failed'?<XCircle size={17}/>:<Clock size={17}/>}<span><strong>{c.name}</strong><small>{labels[c.status]}</small></span></summary><p>{c.instructions}</p><p><b>Esperado:</b> {c.expected}</p>{c.evidence&&<p><b>Registro:</b> {c.evidence}</p>}{delivery&&<ManualReviewControls key={JSON.stringify([projectId,delivery.id,c.id])} projectId={projectId} delivery={delivery} caseId={c.id} disabled={!current||!live}/>}</details>)}</div></>:<p>No hay criterios manuales registrados para esta entrega.</p>}
    <small>La captura no acredita cumplimiento. Los criterios DNA y su evaluación inteligente aún no están conectados.</small>
    {onTests&&<button type="button" className="pf-creative-tool" onClick={onTests}>Abrir Tests <ArrowRight size={16}/></button>}
    <div className="pf-human-evidence"><Camera size={19}/><span>Usa Capturar en el visor para guardar evidencia de una ejecución vinculada a la build.</span></div>
   </aside></div></section>;
}
