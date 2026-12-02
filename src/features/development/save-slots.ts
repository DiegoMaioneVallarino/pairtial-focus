import {captureWorkspace,createSnapshot,sameInventory,saveSnapshot,verifySnapshot,type SnapshotManifest} from './snapshot-storage';
import {loadRoot,ensureReadPermission,scanDirectory} from './workspace-binding';
import {listCommands} from './local-agent';
import {listEvidence,readEvidence} from './evidence-manager';
import {galleryCaptures} from './build-gallery';
import {creativeSelection} from './creative-workspace';
import {useDevelopmentStore} from './development.store';
import {projectSlots} from './save-slot-domain';
export {projectSlots} from './save-slot-domain';
export async function saveCurrentSlot(projectId:string,label:string,intention:string,progress?:(n:number)=>void){
 const w=useDevelopmentStore.getState().projects[projectId],binding=w?.binding;
 if(!binding?.handleId||binding.mode!=='handle')throw Error('Vincula una carpeta para guardar un estado.');
 const handle=binding.handleId,root=await loadRoot(handle);if(!root)throw Error('Carpeta no disponible.');await ensureReadPermission(root);
 const idle=async()=>{if(handle.startsWith('agent:')&&(await listCommands(handle)).jobs.some(j=>j.state==='running'))throw Error('Detén los procesos activos antes de guardar.');};
 await idle();const c=await captureWorkspace(root,binding.exclusions,progress);if(!c.files.length)throw Error('No hay archivos admitidos.');
 if(!sameInventory(c.files,await scanDirectory(root,binding.exclusions)))throw Error('Los archivos cambiaron durante la captura.');await idle();
 if(useDevelopmentStore.getState().projects[projectId]!==w)throw Error('El proyecto cambió durante la captura.');
 const m=createSnapshot(projectId,'workspace',label||'Estado creativo',c.files,binding.exclusions,{rootName:root.name,rootHandleId:handle});
 m.saveSlot=true;m.intention=intention.trim().slice(0,1000);
 const {selected,current}=creativeSelection(w);if(current&&selected&&sameInventory(c.files,w.baseline)){m.sourceDeliveryId=selected.id;m.version=selected.version;try{const rows=galleryCaptures(projectId,selected.id,await listEvidence(projectId),w.galleryCovers?.[selected.id]);for(const r of rows){try{if(await readEvidence(r)){m.coverEvidenceId=r.id;break;}}catch{/* skip corrupt evidence */}}}catch{/* cover is optional */}}
 if(useDevelopmentStore.getState().projects[projectId]!==w)throw Error('El proyecto cambió durante la captura.');await saveSnapshot(m,c);return m;
}
export async function verifySlot(projectId:string,m:SnapshotManifest){if(!projectSlots(projectId,[m]).length)throw Error('Estado no válido para este proyecto.');await verifySnapshot(m);return m;}
