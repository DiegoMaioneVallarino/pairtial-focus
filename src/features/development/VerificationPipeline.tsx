import {ClipboardList,Palette,FolderTree,CheckCircle,Circle,LoaderCircle,Lock} from 'lucide-react';
import type {Change} from './archive';
import {pipelineFiles,pipelineSteps,type PipelinePhase} from './verification-pipeline';
import './verification-pipeline.css';
const messages:Record<PipelinePhase,string>={reading:'Leyendo entrega',mapping:'Destino pendiente de comparación',compared:'Comparación local disponible',applying:'Aplicando con respaldo',recorded:'Aplicación registrada',received:'Entrega recibida · sin aplicación confirmada',discarded:'Entrega descartada',interrupted:'Operación interrumpida · revisar estado'};
export function VerificationPipeline({phase,changes,stage,progress}:{phase:PipelinePhase;changes?:readonly Change[];stage?:string;progress?:{done:number;total:number}|null}){
 const files=pipelineFiles(changes),steps=pipelineSteps(phase);
 return <section className="pf-verification-pipeline" aria-label="Pipeline de verificación"><header><small>BUILD VERIFICATION</small><h3>Verificación de la build</h3><p role="status">{stage||messages[phase]}</p></header>
 <div className="pf-verification-cards"><article><ClipboardList size={28}/><strong>Features</strong><small>Sin análisis LLM</small></article><article><Palette size={28}/><strong>Visual</strong><small>Sin análisis LLM</small></article><article><FolderTree size={28}/><strong>Files</strong><b>{files?files.total:'—'}</b><small>{files?`${files.changed} nuevos o modificados · ${files.identical} idénticos · ${files.preserved} a conservar`:'Comparación pendiente'}</small></article></div>
 <ol className="pf-verification-steps">{steps.map(step=>{const Icon=step.state==='done'?CheckCircle:step.state==='active'?LoaderCircle:step.state==='unavailable'?Lock:Circle;return <li key={step.label} data-state={step.state}><span><Icon size={20}/></span><strong>{step.label}</strong><small>{step.state==='done'?'Registro local':step.state==='active'?'En curso / pendiente':step.state==='unavailable'?'Fase posterior':step.state==='unknown'?'Sin confirmar':'Pendiente'}</small></li>})}</ol>
 {progress&&progress.total>0&&<div className="pf-verification-progress"><progress max={progress.total} value={progress.done}/><small>{progress.done} / {progress.total} archivos analizados</small></div>}
 <p className="pf-verification-note">La comparación de archivos no demuestra cumplimiento funcional. El análisis de ADN, la verificación semántica y el contrato mediante modelos de lenguaje aún no están conectados. Las pruebas autorizadas siguen disponibles en Tests.</p></section>;
}
