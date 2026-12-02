import {automaticCommand,automaticTarget,saveAutomaticResult,automaticResult} from './automatic-tests';
import {listCommands,startCommand,inspectCommand} from './local-agent';
import {loadRoot,scanDirectory} from './workspace-binding';
import {sameInventory,getSnapshot} from './snapshot-storage';
import {inventoryFingerprint} from './diagnosis';
import {useDevelopmentStore,emptyWorkspace} from './development.store';
export async function runChainTests(projectId:string,id:string){
 const current=()=>useDevelopmentStore.getState().projects[projectId]??emptyWorkspace;
 const start=current(),{d,handle}=automaticTarget(start,id),binding=start.binding!;
 const root=await loadRoot(handle);if(!root)throw Error('Reconecta el agente.');
 const listing=await listCommands(handle);if(listing.jobs.some(j=>j.state==='running'))throw Error('Detén los procesos activos.');
 const cmd=automaticCommand(listing.commands);if(cmd.mode==='server')throw Error('La suite debe ser un comando temporal.');
 const before=await scanDirectory(root,binding.exclusions);if(!sameInventory(before,start.baseline)||current()!==start)throw Error('Referencia modificada.');
 if(d.resolution){const m=await getSnapshot(projectId,d.resolution.snapshotId);if(!m||!sameInventory(m.files,before))throw Error('Resolución incompatible.');}else if(d.changes.some(c=>c.after&&!before.some(f=>f.path===c.path&&f.sha256===c.after!.sha256)))throw Error('Entrega incompatible.');
 let job=await startCommand(handle,cmd);const until=Date.now()+cmd.timeoutMs+30000;while(job.state==='running'){if(Date.now()>until)throw Error('No se confirmó el final de la suite.');await new Promise(r=>setTimeout(r,350));job=await inspectCommand(handle,job.id);}
 const matched=sameInventory(before,await scanDirectory(root,binding.exclusions));const fingerprint=matched?await inventoryFingerprint(start):undefined;
 useDevelopmentStore.getState().update(projectId,w=>{if(w!==start)throw Error('Contexto cambiado durante tests.');return saveAutomaticResult(w,id,job,matched,fingerprint);});return automaticResult(job,matched).state;
}
