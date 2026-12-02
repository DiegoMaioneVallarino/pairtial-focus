import {useRef,useState} from 'react';
import {ArrowLeft,GitBranch,ShieldCheck,Download} from 'lucide-react';
import {HoldConfirm} from '../pearl/HoldConfirm';
import {useDevelopmentStore} from './development.store';
import {useProjectsStore} from '../projects/projects.store';
import {experimentVariants} from './experiment-domain';
import {getSnapshot,verifySnapshot,captureWorkspace,sameInventory,type SnapshotManifest} from './snapshot-storage';
import {loadRoot,ensureReadPermission,scanDirectory} from './workspace-binding';
import {listCommands} from './local-agent';
import {planExperiment,experimentZip} from './experiment-selection';
import {galleryDecision} from './build-gallery';
import {downloadContextFile} from './context-export';
import {creativeSelection} from './creative-workspace';
export function ExperimentSelection({projectId,slot,onBack,covers}:{projectId:string;slot:SnapshotManifest;onBack:()=>void;covers:Record<string,string>}){
 const projects=useProjectsStore(s=>s.projects),workspaces=useDevelopmentStore(s=>s.projects);
 const variants=experimentVariants(projectId,slot.id,projects,workspaces);
 const [selected,setSelected]=useState(''),[busy,setBusy]=useState(false),[error,setError]=useState(''),[status,setStatus]=useState(''),[plan,setPlan]=useState<ReturnType<typeof planExperiment>>();
 const lock=useRef(false);
 async function prepare(){if(lock.current)return;lock.current=true;setBusy(true);setError('');setStatus('Comprobando archivos…');setPlan(undefined);try{
  const state=useDevelopmentStore.getState().projects;
  if(!experimentVariants(projectId,slot.id,useProjectsStore.getState().projects,state).some(p=>p.id===selected))throw Error('Variante no vinculada al estado de origen.');
  const original=state[projectId],variant=state[selected],ob=original.binding,vb=variant.binding;
  if(!ob?.handleId||!vb?.handleId||ob.mode!=='handle'||vb.mode!=='handle'||ob.handleId===vb.handleId)throw Error('Se necesitan carpetas independientes vinculadas.');
  const base=await getSnapshot(projectId,slot.id);if(!base?.saveSlot||base.kind!=='workspace'||!base.files.length||base.rootHandleId!==ob.handleId)throw Error('Estado de origen no verificable.');
  const rules=JSON.stringify([...base.exclusions].sort());if([ob,vb].some(b=>JSON.stringify([...b.exclusions].sort())!==rules))throw Error('Las políticas de exclusión no coinciden.');
  await verifySnapshot(base);
  const idle=async()=>{for(const h of [ob.handleId!,vb.handleId!])if(h.startsWith('agent:')&&(await listCommands(h)).jobs.some(j=>j.state==='running'))throw Error('Detén las aplicaciones antes de preparar la integración.');};
  await idle();const a=await loadRoot(ob.handleId),b=await loadRoot(vb.handleId);if(!a||!b)throw Error('Carpetas no disponibles.');await ensureReadPermission(a);await ensureReadPermission(b);if(await a.isSameEntry(b))throw Error('Las raíces coinciden.');
  const oi=await scanDirectory(a,base.exclusions),vc=await captureWorkspace(b,base.exclusions);
  const {selected:d,current}=creativeSelection(variant);if(!d||!current||galleryDecision(d)!=='Aprobada'||!sameInventory(vc.files,variant.baseline))throw Error('Aprueba primero la build activa de la variante y comprueba sus archivos.');
  const p=planExperiment(base.files,oi,vc.files);setPlan(p);
  if(p.conflicts.length||p.deletions.length||!p.writes.length){setStatus('No se generó un ZIP: revisa el resultado.');return;}
  const zip=await experimentZip(p,base.exclusions,async f=>{const blob=vc.blobs.get(f.sha256);if(!blob)throw Error('Contenido ausente.');return blob;});
  if(!sameInventory(oi,await scanDirectory(a,base.exclusions))||!sameInventory(vc.files,await scanDirectory(b,base.exclusions)))throw Error('Los archivos cambiaron durante la preparación.');await idle();
  const latest=useDevelopmentStore.getState().projects;if(latest[projectId]!==original||latest[selected]!==variant)throw Error('El estado del proyecto cambió.');
  downloadContextFile(`experiment-${selected.slice(0,12)}.zip`,zip);setStatus('ZIP preparado. Incorpóralo desde Nueva build del proyecto original, sin prefijo ni eliminación de carpetas. Revisa nuevamente los cambios antes de aplicar.');
 }catch(e){setError(e instanceof Error?e.message:String(e));setStatus('');}finally{lock.current=false;setBusy(false);}}
 return <section className="pf-creative-stage pf-experiment-lab"><button className="pf-ws-link" disabled={busy} onClick={onBack}><ArrowLeft size={18}/> Volver al laboratorio</button><header><GitBranch size={28}/><div><h2>¿Con cuál quieres continuar?</h2><p>Elige la experiencia que prefieres conservar.</p></div></header><div className="pf-slots-grid">{variants.map(v=>{const d=workspaces[v.id].deliveries.at(-1);return <button key={v.id} className="pf-slot" disabled={busy} aria-pressed={selected===v.id} onClick={()=>{setSelected(v.id);setPlan(undefined);setError('');setStatus('');}}><span className="pf-slot-art">{covers[v.id]?<img src={covers[v.id]} alt="Captura de la variante"/>:<GitBranch size={42}/>}</span><strong>{v.name}</strong><small>{d?`${d.version} · ${galleryDecision(d)}`:'Sin entregas'}</small></button>;})}</div>{selected&&<><p><ShieldCheck size={20}/> El proyecto original y las demás variantes permanecen intactos.</p><HoldConfirm disabled={busy} onConfirm={()=>void prepare()}><Download size={20}/> Preparar integración</HoldConfirm></>}{plan&&<div className="pf-experiment-root"><strong>{plan.writes.length} cambios compatibles · {plan.conflicts.length} conflictos · {plan.deletions.length} eliminaciones pendientes</strong><small>{plan.already.length} cambios ya presentes</small>{(plan.conflicts.length>0||plan.deletions.length>0)&&<details><summary>Rutas que requieren revisión</summary>{plan.conflicts.map(p=><p key={p}>Conflicto: {p}</p>)}{plan.deletions.map(p=><p key={p}>Eliminar manualmente: {p}</p>)}</details>}</div>}{status&&<p role="status">{status}</p>}{error&&<p role="alert">{error}</p>}</section>;
}
