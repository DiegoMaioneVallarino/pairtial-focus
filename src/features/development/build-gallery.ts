import type {Delivery,Workspace} from './development.store';
import type {EvidenceRecord} from './evidence-manager';
export function galleryCaptures(projectId:string,deliveryId:string,records:readonly EvidenceRecord[],favorite?:string){
 return records.filter(r=>r.projectId===projectId&&r.deliveryId===deliveryId&&r.kind==='screenshot'&&r.preview==='image').sort((a,b)=>Number(b.id===favorite)-Number(a.id===favorite)||b.createdAt.localeCompare(a.createdAt)||b.id.localeCompare(a.id));
}
export function galleryDecision(d:Delivery){if(d.abandonedAt)return 'Descartada';switch(d.userTests?.at(-1)?.state){case 'approved':return 'Aprobada';case 'corrections':return 'Mejoras solicitadas';case 'discard-requested':return 'Descarte solicitado';default:return 'Pendiente de evaluación';}}
export function setGalleryCover(w:Workspace,projectId:string,deliveryId:string,record:EvidenceRecord){if(!w.deliveries.some(d=>d.id===deliveryId)||!galleryCaptures(projectId,deliveryId,[record]).length)throw Error('La captura no pertenece a esta build.');return {...w,galleryCovers:{...w.galleryCovers,[deliveryId]:record.id}};}
