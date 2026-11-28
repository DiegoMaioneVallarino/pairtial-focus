import type {Delivery,Workspace} from './development.store';
import type {FileRecord} from './archive';
import {validateDeliveryPaths} from './path-mapping';
import {excludedPath,validateInventory} from './workspace-policy';
import {sameInventory,validateManifest, type SnapshotManifest} from './snapshot-storage';
import {matchesDeliverySnapshot,isPendingDelivery} from './version-history';
export const applyLimit=32*1024*1024;
export function planApply(projectId:string,w:Workspace,d:Delivery,m:SnapshotManifest,current:FileRecord[]){
 if(!isPendingDelivery(d)||w.referenceNeedsReview||!w.binding?.handleId?.startsWith('agent:')||!matchesDeliverySnapshot(d,m,projectId))throw new Error('La entrega o raíz no admite aplicación automática.');
 validateManifest(m);if(!sameInventory(current,w.baseline))throw new Error('La carpeta local cambió respecto a la referencia. No se sobrescribirá nada. Resuelve los cambios locales primero.');
 const rules=w.binding.exclusions;const incoming=d.changes.flatMap(c=>c.after?[c.after]:[]);if(!sameInventory(incoming,m.files)||m.files.some(f=>excludedPath(f.path,rules)))throw new Error('El snapshot no coincide con los archivos autorizados.');
 validateDeliveryPaths(m.files,current);const map=new Map(current.map(f=>[f.path,f]));const changes=[];let bytes=0;
 for(const f of m.files){const old=map.get(f.path);const c=d.changes.find(c=>c.path===f.path);if(!c||c.before?.sha256!==old?.sha256||c.before?.size!==old?.size)throw new Error('Referencia de entrega incompatible: '+f.path);if(old?.sha256===f.sha256&&old.size===f.size)continue;bytes+=f.size;changes.push({file:f,before:old?.sha256??null});map.set(f.path,f);}
 if(!changes.length)throw new Error('No hay escrituras necesarias. Comprueba los hashes con el flujo manual.');if(bytes>applyLimit)throw new Error('La aplicación automática admite hasta 32 MiB de archivos modificados.');const expected=[...map.values()];validateInventory(expected);return {changes,expected,bytes};
}
export async function encodeApplyBlob(blob:Blob){const bytes=new Uint8Array(await blob.arrayBuffer());let binary='';for(let i=0;i<bytes.length;i+=16384)binary+=String.fromCharCode(...bytes.subarray(i,i+16384));return btoa(binary);}
