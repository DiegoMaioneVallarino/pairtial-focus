import type {EvidenceRecord} from './evidence-manager';
export interface Region {x:number;y:number;width:number;height:number}
export interface VisualAnnotation {id:string;region:Region;note:string}
export const annotationKey=(r:EvidenceRecord)=>JSON.stringify([r.projectId,r.deliveryId,r.id,r.sha256]);
export function regionBetween(a:{x:number;y:number},b:{x:number;y:number}):Region{const clamp=(x:number)=>Math.max(0,Math.min(1,x));if(![a.x,a.y,b.x,b.y].every(Number.isFinite))throw Error('Coordenadas inválidas.');const x=clamp(Math.min(a.x,b.x)),y=clamp(Math.min(a.y,b.y));return {x,y,width:clamp(Math.max(a.x,b.x))-x,height:clamp(Math.max(a.y,b.y))-y};}
export function validAnnotation(a:VisualAnnotation){const {x,y,width,height}=a.region;return typeof a.id==='string'&&!!a.id&&typeof a.note==='string'&&a.note.length<=2000&&[x,y,width,height].every(Number.isFinite)&&x>=0&&y>=0&&width>0&&height>0&&x+width<=1.000000001&&y+height<=1.000000001;}
export function parseAnnotations(raw:string|null):VisualAnnotation[]{if(!raw)return [];const rows:unknown=JSON.parse(raw);if(!Array.isArray(rows)||rows.length>100||!rows.every(a=>a&&a.region&&validAnnotation(a))||new Set(rows.map(a=>a.id)).size!==rows.length)throw Error('Registro de anotaciones inválido.');return rows;}
export function loadAnnotations(r:EvidenceRecord){return parseAnnotations(localStorage.getItem('pf-visual-annotations:'+annotationKey(r)));}
export function saveAnnotations(r:EvidenceRecord,rows:VisualAnnotation[]){const raw=JSON.stringify(rows);parseAnnotations(raw);localStorage.setItem('pf-visual-annotations:'+annotationKey(r),raw);}
