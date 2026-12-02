import type {FileRecord} from './archive';
import {validateDeliveryPaths} from './path-mapping';
import {validateInventory,workspaceLimits,excludedPath} from './workspace-policy';
import {verifiedBlob} from './snapshot-storage';
import {makeBinaryZip} from './context-export';
const equal=(a?:FileRecord,b?:FileRecord)=>a?.sha256===b?.sha256&&a?.size===b?.size;
/** Three-way comparison. No deletion or merge is performed by this engine. */
export function planExperiment(base:readonly FileRecord[],original:readonly FileRecord[],variant:readonly FileRecord[]){
 for(const inventory of [base,original,variant]){validateInventory(inventory);validateDeliveryPaths(inventory);}
 const b=new Map(base.map(f=>[f.path,f])),o=new Map(original.map(f=>[f.path,f])),v=new Map(variant.map(f=>[f.path,f]));
 const writes:FileRecord[]=[],conflicts:string[]=[],deletions:string[]=[],already:string[]=[];
 for(const path of [...new Set([...b.keys(),...v.keys()])].sort()){
  const before=b.get(path),current=o.get(path),next=v.get(path);
  if(equal(before,next))continue;
  if(equal(current,next)){already.push(path);continue;}
  if(!equal(before,current)){conflicts.push(path);continue;}
  if(!next){deletions.push(path);continue;}writes.push(next);
 }
 validateDeliveryPaths(writes,original);validateInventory([...original.filter(f=>!writes.some(w=>w.path===f.path)),...writes]);
 return {writes,conflicts,deletions,already};
}
export async function experimentZip(plan:ReturnType<typeof planExperiment>,rules:readonly string[],read:(f:FileRecord)=>Promise<Blob>){
 if(plan.conflicts.length||plan.deletions.length||!plan.writes.length)throw Error('La integración requiere cambios compatibles y no admite eliminaciones.');
 validateDeliveryPaths(plan.writes);validateInventory(plan.writes);
 const entries=[];for(const f of plan.writes){if(excludedPath(f.path,rules))throw Error('Ruta excluida: '+f.path);const blob=await verifiedBlob(f,await read(f));entries.push({path:f.path,data:new Uint8Array(await blob.arrayBuffer())});}
 return new Blob([makeBinaryZip(entries,workspaceLimits.totalBytes+8*1024*1024)],{type:'application/zip'});
}
