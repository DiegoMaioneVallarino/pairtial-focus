import type {FileRecord} from './archive';
import {deliveryPath,validateDeliveryPaths} from './path-mapping';
import {excludedPath,validateInventory,workspaceLimits} from './workspace-policy';
import {validateManifest,verifiedBlob,sameInventory,type SnapshotManifest} from './snapshot-storage';
import {makeBinaryZip} from './context-export';
export type RestoreMode='selected'|'all'|'exact';
export type RestoreChange={path:string;kind:'create'|'replace'|'keep'|'remove';before?:FileRecord;after?:FileRecord};
export interface RestorePlan {schema:1;id:string;projectId:string;sourceId:string;rootHandleId:string;rootName:string;mode:RestoreMode;createdAt:string;exclusions:string[];changes:RestoreChange[];expected:FileRecord[];observed:FileRecord[]}
export interface RestoreRecord {plan:RestorePlan;backupId:string;verifiedAt?:string}
export function planRestore(source:SnapshotManifest,current:FileRecord[],root:{id:string;name:string;projectId:string;exclusions:readonly string[]},mode:RestoreMode,selected:readonly string[]=[]):RestorePlan{
 if(!['selected','all','exact'].includes(mode))throw new Error('Modo de restauración inválido.');
 validateManifest(source);validateInventory(current);validateDeliveryPaths(current);
 if(source.projectId!==root.projectId||!root.id)throw new Error('El snapshot no corresponde al proyecto vinculado.');
 if(source.kind==='workspace'&&source.rootHandleId!==root.id)throw new Error('La raíz histórica no coincide con la vinculación actual. Exporta la copia para recuperación manual independiente.');
 if(mode==='exact'&&source.kind!=='workspace')throw new Error('Una entrega no es un estado completo de la carpeta.');
 const rules=[...root.exclusions];
 if(current.some(f=>excludedPath(deliveryPath(f.path),rules)))throw new Error('El inventario actual contiene rutas excluidas.');
 const desired=new Map(source.files.map(f=>[f.path,f]));const chosen=mode==='selected'?[...new Set(selected)]:[...desired.keys()];
 if(mode==='selected'&&!chosen.length)throw new Error('Selecciona al menos un archivo.');
 const live=new Map(current.map(f=>[f.path,f])),expected=new Map(live),changes:RestoreChange[]=[];
 for(const path of chosen){const after=desired.get(path);if(!after)throw new Error(`Ruta fuera del snapshot: ${path}`);if(excludedPath(path,rules))throw new Error(`Ruta excluida actualmente: ${path}`);const before=live.get(path);const kind=!before?'create':before.sha256===after.sha256&&before.size===after.size?'keep':'replace';changes.push({path,kind,before,after});expected.set(path,after);}
 if(mode==='exact')for(const f of current){if(!desired.has(f.path)&&!excludedPath(f.path,source.exclusions)){changes.push({path:f.path,kind:'remove',before:f});expected.delete(f.path);}}
 // No implicit case renames or file/directory replacement, even in exact mode.
 validateDeliveryPaths(chosen.map(p=>desired.get(p)!),current);const next=[...expected.values()];validateInventory(next);validateDeliveryPaths(next);
 return {schema:1,id:crypto.randomUUID(),projectId:root.projectId,sourceId:source.id,rootHandleId:root.id,rootName:root.name,mode,createdAt:new Date().toISOString(),exclusions:rules,changes,expected:next,observed:current.map(f=>({...f}))};
}
export function restoreDifferences(plan:RestorePlan,observed:FileRecord[]){const actual=new Map(observed.map(f=>[f.path,f])),expected=new Map(plan.expected.map(f=>[f.path,f]));return [...plan.expected.filter(f=>actual.get(f.path)?.sha256!==f.sha256||actual.get(f.path)?.size!==f.size).map(f=>f.path),...observed.filter(f=>!expected.has(f.path)).map(f=>f.path)];}
export function assertRestoreFresh(plan:RestorePlan,current:FileRecord[]){if(!sameInventory(plan.observed,current))throw new Error('La carpeta cambió desde la comparación. Vuelve a preparar el plan.');}
export async function buildRestorePackage(plan:RestorePlan,backup:SnapshotManifest,read:(path:string)=>Promise<Blob>):Promise<Blob>{
 validateManifest(backup);if(backup.kind!=='workspace'||backup.projectId!==plan.projectId||backup.rootHandleId!==plan.rootHandleId||!sameInventory(backup.files,plan.observed))throw new Error('El respaldo no corresponde al estado previo.');
 const entries:{path:string;data:Uint8Array}[]=[];
 for(const change of plan.changes){if(change.kind!=='create'&&change.kind!=='replace')continue;if(!change.after||change.after.path!==change.path||excludedPath(deliveryPath(change.path),plan.exclusions))throw new Error('Ruta de restauración inválida.');const blob=await verifiedBlob(change.after,await read(change.path));entries.push({path:`files/${change.path}`,data:new Uint8Array(await blob.arrayBuffer())});}
 const enc=new TextEncoder();entries.push({path:'restore-manifest.json',data:enc.encode(JSON.stringify({plan,backupId:backup.id},null,2))});
 entries.push({path:'RESTORE.txt',data:enc.encode(['RESTAURACIÓN MANUAL — NO EJECUTA NI MODIFICA ARCHIVOS','Raíz: '+plan.rootName,'Respaldo previo: '+backup.id,'Detén ediciones. Conserva y exporta el respaldo fuera del navegador. Copia únicamente el contenido de files/ a la raíz vinculada, no la carpeta files/ en sí.','Elimina manualmente solo las rutas siguientes si confirmaste modo exacto. No elimines directorios completos ni rutas excluidas.','',...plan.changes.filter(c=>c.kind==='remove').map(c=>c.path),'','Después vuelve a Pairtial Focus, comprueba los hashes y confirma el inventario.'].join('\n'))});
 return new Blob([makeBinaryZip(entries,workspaceLimits.totalBytes+16*1024*1024)],{type:'application/zip'});
}
// A separate additive database preserves existing snapshot and Zustand schemas.
function db():Promise<IDBDatabase>{return new Promise((resolve,reject)=>{const r=indexedDB.open('pairtial-restore-history',1);r.onupgradeneeded=()=>r.result.createObjectStore('plans',{keyPath:'plan.id'}).createIndex('projectId','plan.projectId');r.onsuccess=()=>resolve(r.result);r.onerror=()=>reject(r.error);r.onblocked=()=>reject(new Error('Historial de restauraciones bloqueado.'));});}
async function access<T>(mode:IDBTransactionMode,fn:(s:IDBObjectStore)=>IDBRequest<T>){const d=await db();try{return await new Promise<T>((resolve,reject)=>{const tx=d.transaction('plans',mode);const req=fn(tx.objectStore('plans'));tx.oncomplete=()=>resolve(req.result);tx.onabort=()=>reject(tx.error??new Error('Operación cancelada.'));tx.onerror=()=>reject(tx.error);});}finally{d.close();}}
export async function registerRestore(record:RestoreRecord){await access('readwrite',s=>s.add(record));}
export async function listRestores(projectId:string):Promise<RestoreRecord[]>{const rows=await access('readonly',s=>s.index('projectId').getAll(projectId)) as RestoreRecord[];return rows.sort((a,b)=>b.plan.createdAt.localeCompare(a.plan.createdAt));}
export async function markRestoreVerified(record:RestoreRecord,observed:FileRecord[]){if(restoreDifferences(record.plan,observed).length)throw new Error('El estado observado no coincide con el plan.');await access('readwrite',s=>s.put({...record,verifiedAt:record.verifiedAt??new Date().toISOString()}));}
