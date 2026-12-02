import type {Workspace,Delivery} from './development.store';
import type {FileRecord} from './archive';
import type {GitObservation} from './local-agent';
import {fingerprintInventory} from './diagnosis';
import {latestAppliedDelivery} from './version-history';
import {matchesReleaseSnapshot,type ReleaseReceipt} from './automatic-versioning';
import {sameInventory,type SnapshotManifest} from './snapshot-storage';
import {validateInventory} from './workspace-policy';
import {validateDeliveryPaths} from './path-mapping';

export function compareInventories(before:readonly FileRecord[],after:readonly FileRecord[]){
 for(const files of [before,after]){validateInventory([...files]);validateDeliveryPaths([...files]);if(files.some(f=>!Number.isSafeInteger(f.size)||f.size<0||!/^[a-f0-9]{64}$/.test(f.sha256)))throw Error('Metadatos de inventario inválidos.');}
 const a=new Map(before.map(f=>[f.path,f])),b=new Map(after.map(f=>[f.path,f]));
 return [...new Set([...a.keys(),...b.keys()])].sort().flatMap(path=>{const old=a.get(path),next=b.get(path);if(old&&next&&old.size===next.size&&old.sha256===next.sha256)return [];return [{path,kind:!old?'added' as const:!next?'removed' as const:'modified' as const,before:old,after:next}];});
}
export function releaseChoices(w:Workspace){return w.deliveries.flatMap(d=>(d.releases??[]).map(r=>({delivery:d,receipt:r})));}
export async function verifiedRelease(projectId:string,d:Delivery,r:ReleaseReceipt,get:(id:string)=>Promise<SnapshotManifest|undefined>,verify:(m:SnapshotManifest)=>Promise<unknown>){const m=await get(r.snapshotId);if(!m||!await matchesReleaseSnapshot(projectId,d.id,r,m))throw Error('El snapshot definitivo no coincide con el cierre.');await verify(m);return m;}
export async function auditVersion(w:Workspace,observed:FileRecord[],git?:GitObservation,now=new Date().toISOString()){
 const binding=w.binding;if(!binding?.handleId)throw Error('Vincula una carpeta para verificar sus archivos.');
 const changes=compareInventories(w.baseline,observed),fingerprint=await fingerprintInventory(binding.handleId,binding.exclusions,observed);
 const applied=latestAppliedDelivery(w.deliveries),restored=!!w.lastRestore&&(!applied?.appliedAt||w.lastRestore.verifiedAt>=applied.appliedAt);
 const releases=releaseChoices(w);const approved=releases.filter(({receipt:r})=>r.fingerprint===fingerprint);
 const commits=approved.flatMap(({delivery:d,receipt:r})=>[...(d.gitReceipts??[]).filter(g=>g.jobId===r.jobId).map(g=>g.hash),...(r.commitHash?[r.commitHash]:[])]);
 const currentCommit=git?.head&&git.hidden===0&&git.changes.length===0&&commits.includes(git.head)?git.head:null;
 const latestTest=applied?.automaticTests?.at(-1);
 const testCurrent=!!latestTest&&latestTest.inventoryFingerprint===fingerprint&&latestTest.state==='passed'&&latestTest.complete&&latestTest.inventoryMatched&&latestTest.summary?.success===true&&latestTest.summary.total>0&&latestTest.summary.passed===latestTest.summary.total&&!restored&&!w.referenceNeedsReview&&!changes.length;
 return {schema:1 as const,observedAt:now,rootHandleId:binding.handleId,exclusions:[...binding.exclusions],fingerprint,files:observed.length,changes,referenceMatches:!changes.length,referenceNeedsReview:!!w.referenceNeedsReview,latestReceived:w.deliveries.at(-1)?.id??null,lastApplied:applied?.id??null,restored:restored?w.lastRestore!.id:null,matchingClosures:approved.map(({delivery:d,receipt:r})=>({deliveryId:d.id,jobId:r.jobId,snapshotId:r.snapshotId,evidenceIds:[...r.evidenceIds??[]]})),testCurrent,git:git?{head:git.head,branch:git.branch,changes:git.changes.length,hidden:git.hidden,matchingRecordedCommit:currentCommit,observedAt:git.observedAt}:null,publication:'unverified' as const};
}
export function compareReleaseSnapshots(a:SnapshotManifest,b:SnapshotManifest){if(a.projectId!==b.projectId||a.kind!=='workspace'||b.kind!=='workspace'||a.rootHandleId!==b.rootHandleId||JSON.stringify([...a.exclusions].sort())!==JSON.stringify([...b.exclusions].sort()))throw Error('Los cierres no comparten raíz y exclusiones; la comparación podría confundir rutas excluidas con eliminaciones.');return compareInventories(a.files,b.files);}
export async function inspectVersion(start:Workspace,ports:{current:()=>Workspace;scan:()=>Promise<FileRecord[]>;git?:()=>Promise<GitObservation|undefined>}){
 const first=await ports.scan();const git=ports.git?await ports.git():undefined;const second=await ports.scan();if(ports.current()!==start||!sameInventory(first,second))throw Error('El proyecto cambió durante la verificación. Detén las ediciones y repite.');const result=await auditVersion(start,second,git);if(ports.current()!==start)throw Error('La referencia cambió durante la verificación.');return result;
}
