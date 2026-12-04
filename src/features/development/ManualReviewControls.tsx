import {useState} from 'react';
import {CheckCircle,XCircle,Clock} from 'lucide-react';
import {useDevelopmentStore,type Delivery,type CheckStatus} from './development.store';
import {recordHumanReview} from './human-build-verifier';
import './manual-review-controls.css';
export function ManualReviewControls({projectId,delivery,caseId,disabled=false}:{projectId:string;delivery:Delivery;caseId:string;disabled?:boolean}){
 const [status,setStatus]=useState<CheckStatus|null>(null),[evidence,setEvidence]=useState(''),[error,setError]=useState(''),[notice,setNotice]=useState('');
 const enabled=!!delivery.appliedAt&&!delivery.abandonedAt&&!disabled;
 function save(){if(!enabled||!status||!evidence.trim())return;try{useDevelopmentStore.getState().update(projectId,w=>recordHumanReview(w,delivery,caseId,status,evidence));setStatus(null);setEvidence('');setError('');setNotice('Resultado manual registrado en Tests.');}catch(e){setError(e instanceof Error?e.message:String(e));setNotice('');}}
 return <div className="pf-manual-review"><small>{enabled?'Registra solo lo que comprobaste personalmente en esta entrega.':'Registro no disponible en este contexto.'}</small><div className="pf-manual-options" role="group" aria-label="Resultado manual">{([{id:'passed',label:'Correcta',Icon:CheckCircle},{id:'failed',label:'Fallida',Icon:XCircle},{id:'pending',label:'Repetir',Icon:Clock}] as const).map(({id,label,Icon})=><button type="button" key={id} disabled={!enabled} aria-pressed={status===id} onClick={()=>{setStatus(id);setNotice('');}}><Icon size={18}/>{label}</button>)}</div>{status&&<><textarea aria-label="Evidencia o motivo del resultado" disabled={!enabled} value={evidence} maxLength={4096} onChange={e=>setEvidence(e.target.value)} placeholder="¿Qué comprobaste? Describe la evidencia o el motivo."/><button type="button" className="pf-creative-tool" disabled={!enabled||!evidence.trim()} onClick={save}>Registrar resultado</button><small>Un nuevo resultado conserva el historial e invalida la validación anterior.</small></>}{error&&<p role="alert">{error}</p>}{notice&&<p role="status">{notice}</p>}</div>;
}
