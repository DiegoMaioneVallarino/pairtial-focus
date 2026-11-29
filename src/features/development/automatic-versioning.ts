import type {Workspace} from './development.store';
import {fingerprintInventory} from './diagnosis';
import {checkUserTestFingerprint} from './user-test';
import {sameInventory,type CapturedSnapshot,type SnapshotManifest} from './snapshot-storage';
import type {FileRecord} from './archive';
import type {EvidenceRecord} from './evidence-manager';
export type ReleaseReceipt={schema:1;sessionId:string;jobId:string;fingerprint:string;snapshotId:string;closedAt:string;version:string;passed:number;total:number;fileCount:number;noteCount:number;evidenceIds:string[];commitHash?:string};
export type ReleasePorts={current:()=>Workspace;capture:()=>Promise<CapturedSnapshot>;scan:()=>Promise<FileRecord[]>;get:(id:string)=>Promise<SnapshotManifest|undefined>;save:(m:SnapshotManifest,c:CapturedSnapshot)=>Promise<void>;verify:(m:SnapshotManifest)=>Promise<unknown>;evidence:()=>Promise<EvidenceRecord[]>;verifyEvidence:(r:EvidenceRecord)=>Promise<unknown>;idle:()=>Promise<void>;commit:(start:Workspace,next:Workspace)=>void;now?:()=>string};
export async function releaseTarget(w:Workspace,id:string){const {d,record,handle}=await checkUserTestFingerprint(w,id);const session=d.userTests?.find(s=>s.jobId===record.jobId);if(!session||session.state!=='approved'||!session.finishedAt||session.fingerprint!==record.inventoryFingerprint)throw Error('Se requiere User Test aprobado para la última suite vigente.');return {d,record,handle,session};}
export function releaseForJob(w:Workspace,id:string,jobId:string){return w.deliveries.find(d=>d.id===id)?.releases?.find(r=>r.jobId===jobId);}
export async function matchesReleaseSnapshot(projectId:string,deliveryId:string,r:ReleaseReceipt,m:SnapshotManifest){return m.projectId===projectId&&m.id===r.snapshotId&&m.kind==='workspace'&&m.deliveryId===deliveryId&&m.version===r.version&&m.files.length===r.fileCount&&await fingerprintInventory(m.rootHandleId??null,m.exclusions,m.files)===r.fingerprint;}
async function snapshotId(projectId:string,id:string,jobId:string){const digest=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(JSON.stringify([projectId,id,jobId])));return 'release-'+Array.from(new Uint8Array(digest),n=>n.toString(16).padStart(2,'0')).join('');}
/** Capture immutable eligible bytes; never edit source, Git or manual documentation. A saved but unlinked snapshot can be reused after interruption. */
export async function closeRelease(projectId:string,id:string,p:ReleasePorts):Promise<ReleaseReceipt>{
 const start=p.current(),{d,record,handle,session}=await releaseTarget(start,id),binding=start.binding!;
 const existing=releaseForJob(start,id,record.jobId);if(existing)return existing;
 if((d.releases??[]).length>=40)throw Error('Límite de cierres de esta entrega.');
 const assertFresh=()=>{if(p.current()!==start)throw Error('El proyecto cambió durante el cierre. Revisa la referencia.');};
 await p.idle();assertFresh();
 const records=session.evidenceIds.length?(await p.evidence()).filter(e=>e.projectId===projectId&&e.deliveryId===id&&session.evidenceIds.includes(e.id)):[];
 if(records.length!==session.evidenceIds.length||new Set(records.map(e=>e.id)).size!==records.length)throw Error('Faltan evidencias de User Test.');
 for(const e of records)await p.verifyEvidence(e);assertFresh();
 const sid=await snapshotId(projectId,id,record.jobId),now=p.now??(()=>new Date().toISOString());
 let m=await p.get(sid);assertFresh();
 if(!m){const c=await p.capture();assertFresh();if(!sameInventory(start.baseline,c.files))throw Error('El contenido físico ya no coincide con la suite aprobada.');m={schema:1,id:sid,projectId,kind:'workspace',label:`Cierre · ${d.version}`,createdAt:now(),rootName:binding.rootName,rootHandleId:handle,deliveryId:id,version:d.version,exclusions:[...binding.exclusions],files:c.files};await p.save(m,c);}
 if(m.id!==sid||m.projectId!==projectId||m.kind!=='workspace'||m.rootHandleId!==handle||m.deliveryId!==id||m.version!==d.version||JSON.stringify([...m.exclusions].sort())!==JSON.stringify([...binding.exclusions].sort())||!sameInventory(start.baseline,m.files))throw Error('El snapshot de cierre no coincide con la referencia.');
 await p.verify(m);await p.idle();if(!sameInventory(start.baseline,await p.scan()))throw Error('El contenido físico cambió durante el cierre. Repite las pruebas.');assertFresh();
 const receipt:ReleaseReceipt={schema:1,sessionId:session.id,jobId:record.jobId,fingerprint:session.fingerprint,snapshotId:sid,closedAt:now(),version:d.version,passed:record.summary!.passed,total:record.summary!.total,fileCount:m.files.length,noteCount:session.notes.length,evidenceIds:[...session.evidenceIds],...(d.diagnosisReceipt?.jobId===record.jobId?{commitHash:d.diagnosisReceipt.hash}:{})};
 const deliveries=start.deliveries.map(x=>x.id===id?{...x,releases:[...(x.releases??[]),receipt]}:x);
 if(new TextEncoder().encode(JSON.stringify(deliveries.map(x=>x.releases??[]))).length>512*1024)throw Error('Límite del historial de cierres alcanzado.');
 p.commit(start,{...start,deliveries});return receipt;
}
