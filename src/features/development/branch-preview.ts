import {galleryCaptures} from './build-gallery';
import type {EvidenceRecord} from './evidence-manager';
export async function branchPreview(projectId:string,deliveryId:string,records:readonly EvidenceRecord[],favorite:string|undefined,load:(r:EvidenceRecord)=>Promise<Blob|undefined>,cancelled:()=>boolean){
 const candidates=galleryCaptures(projectId,deliveryId,records,favorite);
 for(const record of candidates){if(cancelled())return;try{const blob=await load(record);if(cancelled())return;if(blob)return {record,blob};}catch{/* Try another verified capture of the same build. */}}
}
