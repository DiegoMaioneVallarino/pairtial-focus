import type {Delivery} from './development.store';
import {matchesReleaseSnapshot} from './automatic-versioning';
import {getSnapshot,verifySnapshot,readSnapshotFile,verifiedBlob,validateManifest,type SnapshotManifest} from './snapshot-storage';
import {makeBinaryZip} from './context-export';
import {workspaceLimits} from './workspace-policy';
export async function historicalSnapshot(projectId:string,delivery:Delivery,ports={get:getSnapshot,match:matchesReleaseSnapshot,verify:verifySnapshot}):Promise<SnapshotManifest>{
 for(const receipt of [...(delivery.releases??[])].reverse()){
  const m=await ports.get(projectId,receipt.snapshotId);
  if(!m||m.kind!=='workspace'||m.projectId!==projectId||m.deliveryId!==delivery.id||!m.files.length)continue;
  if(!await ports.match(projectId,delivery.id,receipt,m))continue;
  validateManifest(m);await ports.verify(m);return m;
 }
 throw Error('Esta build no tiene un snapshot completo de cierre verificable. Un ZIP de cambios no es una aplicación completa.');
}
/** Export only original source paths, never a manifest or overlay in the project tree. */
export async function historicalSourceZip(m:SnapshotManifest,read=readSnapshotFile,progress?:(n:number)=>void):Promise<Blob>{
 validateManifest(m);if(m.kind!=='workspace'||(!m.deliveryId&&!m.saveSlot)||!m.files.length)throw Error('Se requiere un snapshot completo vinculado a una entrega.');
 const entries=[];for(const f of m.files){const b=await verifiedBlob(f,await read(m,f.path));entries.push({path:f.path,data:new Uint8Array(await b.arrayBuffer())});progress?.(entries.length);}
 return new Blob([makeBinaryZip(entries,workspaceLimits.totalBytes+8*1024*1024)],{type:'application/zip'});
}
