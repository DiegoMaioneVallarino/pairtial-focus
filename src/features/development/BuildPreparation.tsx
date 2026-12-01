import {useEffect,useRef,useState} from 'react';
import {CheckCircle,Circle,LoaderCircle,AlertTriangle,Terminal,Square,Package} from 'lucide-react';
import {desktopBridge} from '../desktop/bridge';
import {useDevelopmentStore,emptyWorkspace} from './development.store';
import {automaticTarget,automaticResult,saveAutomaticResult} from './automatic-tests';
import {loadRoot,scanDirectory} from './workspace-binding';
import {sameInventory,getSnapshot} from './snapshot-storage';
import {listCommands,startCommand,inspectCommand,cancelCommand,type AuthorizedCommand} from './local-agent';
import {inventoryFingerprint} from './diagnosis';
import {dependencyChanges,preparationCommands,preparationSteps,successfulCommand,requestPreparedLaunch} from './build-preparation';
import './build-preparation.css';
const pause=(ms:number)=>new Promise<void>(r=>setTimeout(r,ms));
export function BuildPreparation({projectId,deliveryId,onBusy,onReady,onHistory}:{projectId:string;deliveryId:string;onBusy:(busy:boolean)=>void;onReady:()=>void;onHistory:()=>void}){
 const [step,setStep]=useState(0),[error,setError]=useState(''),[output,setOutput]=useState(''),[skipped,setSkipped]=useState(false),[finished,setFinished]=useState(false);
 const started=useRef(false),mounted=useRef(true),cancelled=useRef(false),callbacks=useRef({onBusy,onReady});callbacks.current={onBusy,onReady};
 const current=()=>useDevelopmentStore.getState().projects[projectId]??emptyWorkspace;
 useEffect(()=>{mounted.current=true;if(!started.current){started.current=true;void prepare();}return()=>{mounted.current=false;};},[projectId,deliveryId]);
 async function prepare(){callbacks.current.onBusy(true);try{
 if(!desktopBridge())throw Error('Abre Glass Desktop para preparar y visualizar automáticamente la aplicación.');
 const w=current(),{d,handle}=automaticTarget(w,deliveryId),binding=w.binding!,root=await loadRoot(handle);if(!root)throw Error('Reconecta la raíz autorizada.');
 const verify=async()=>{if(cancelled.current||!mounted.current)throw Error('Preparación cancelada.');if(current()!==w||!sameInventory(w.baseline,await scanDirectory(root,binding.exclusions))||current()!==w)throw Error('La referencia física cambió; revisa Archivos antes de continuar.');};
 await verify();setStep(1);if(!d.applyReceipt?.backupSnapshotId||!await getSnapshot(projectId,d.applyReceipt.backupSnapshotId))throw Error('No se encuentra el respaldo registrado.');
 const data=await listCommands(handle);if(data.jobs.some(j=>j.state==='running'))throw Error('Ya existe un proceso activo.');const plan=preparationCommands(data.commands,dependencyChanges(d));
 async function run(cmd:AuthorizedCommand){await verify();let j=await startCommand(handle,cmd);let stopSent=false;while(j.state==='running'){if((cancelled.current||!mounted.current)&&!stopSent){stopSent=true;await cancelCommand(handle,j.id);}if(mounted.current)setOutput(j.output);await pause(400);j=await inspectCommand(handle,j.id);}if(mounted.current)setOutput(j.output);return j;}
 setStep(2);if(plan.install){const j=await run(plan.install);if(!successfulCommand(j))throw Error('No se pudieron preparar las dependencias: '+j.state);await verify();}else setSkipped(true);
 setStep(3);const j=await run(plan.test);let matched=false;try{await verify();matched=true;}catch{/* record incomplete rather than claiming success */}const fingerprint=matched?await inventoryFingerprint(w):undefined;
 useDevelopmentStore.getState().update(projectId,x=>{if(x!==w)throw Error('La referencia cambió durante las pruebas.');return saveAutomaticResult(x,deliveryId,j,matched,fingerprint);});
 if(cancelled.current||!mounted.current||automaticResult(j,matched).state!=='passed')throw Error('La suite no quedó completamente aprobada; no se iniciará la aplicación.');
 const prepared=current();const latest=await listCommands(handle);if(cancelled.current||!mounted.current||current()!==prepared||latest.jobs.some(j=>j.state==='running')||!latest.commands.some(c=>c.id===plan.launch.id&&c.revision===plan.launch.revision))throw Error('Cambió el entorno de ejecución.');
 requestPreparedLaunch(projectId,deliveryId,prepared,plan.launch.revision);setStep(4);setFinished(true);callbacks.current.onBusy(false);callbacks.current.onReady();
 }catch(e){if(mounted.current)setError(e instanceof Error?e.message:String(e));}finally{callbacks.current.onBusy(false);}}
 function cancel(){cancelled.current=true;}
 return <section className="pf-preparation" aria-label="Preparación automática"><div className="pf-preparation-hero"><span className="pf-preparation-orb"><Package size={42}/></span><h3>{error?'La preparación necesita atención':finished?'Abriendo tu aplicación':'Preparando tu aplicación'}</h3><p>Los pasos se completan con resultados reales del motor local.</p></div><div role="status">{preparationSteps.map((label,i)=>{const complete=i<step,Icon=complete?CheckCircle:i===step&&!error?LoaderCircle:Circle;return <div key={label} className={`pf-preparation-step ${complete?'complete':i===step?'active':''}`}><Icon size={21}/><span>{label}</span><small>{i===2&&skipped?'Sin cambios detectados':complete?'Listo':i===step?(error?'Interrumpido':'En proceso'):'Pendiente'}</small></div>;})}</div>{error&&<p role="alert" className="pf-zip-warning"><AlertTriangle size={20}/>{error}</p>}<details><summary><Terminal size={18}/> Consultar detalles técnicos</summary><pre>{output||'Sin salida registrada.'}</pre></details>{error?<button className="pf-zip-primary" onClick={onHistory}>Revisar pruebas y entrega</button>:!finished&&<button className="pf-creative-tool" onClick={()=>void cancel()}><Square size={18}/> Cancelar preparación</button>}</section>;
}
