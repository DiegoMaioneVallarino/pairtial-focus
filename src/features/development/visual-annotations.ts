import type {EvidenceRecord} from './evidence-manager';
export interface Region {x:number;y:number;width:number;height:number}
export type DrawingTool='rectangle'|'ellipse'|'lasso'|'brush'|'arrow'|'text';
export interface Point {x:number;y:number}
export const drawingColors=['#ed9859','#a48acb','#79ac99','#75a9dc','#e57878','#ffffff','#e5b94f'] as const;
export interface VisualAnnotation {id:string;region:Region;note:string;tool?:DrawingTool;color?:string;points?:Point[]}
export function clampPoint(p:Point):Point{if(!Number.isFinite(p.x)||!Number.isFinite(p.y))throw Error('Coordenadas inválidas.');return {x:Math.max(0,Math.min(1,p.x)),y:Math.max(0,Math.min(1,p.y))};}
export function drawingRegion(points:Point[]):Region{if(!points.length)throw Error('Trazo vacío.');const p=points.map(clampPoint);const x=Math.min(...p.map(q=>q.x)),y=Math.min(...p.map(q=>q.y));return {x:Math.min(x,.999),y:Math.min(y,.999),width:Math.max(.001,Math.max(...p.map(q=>q.x))-x),height:Math.max(.001,Math.max(...p.map(q=>q.y))-y)};}
export function makeDrawing(id:string,tool:DrawingTool,color:string,points:Point[]):VisualAnnotation{const p=points.map(clampPoint);if(p.length<2||p.length>512)throw Error('Trazo inválido.');const a={id,tool,color,points:p,region:drawingRegion(p),note:''};if(!validAnnotation(a))throw Error('Anotación inválida.');return a;}

export const annotationKey=(r:EvidenceRecord)=>JSON.stringify([r.projectId,r.deliveryId,r.id,r.sha256]);
export function regionBetween(a:{x:number;y:number},b:{x:number;y:number}):Region{const clamp=(x:number)=>Math.max(0,Math.min(1,x));if(![a.x,a.y,b.x,b.y].every(Number.isFinite))throw Error('Coordenadas inválidas.');const x=clamp(Math.min(a.x,b.x)),y=clamp(Math.min(a.y,b.y));return {x,y,width:clamp(Math.max(a.x,b.x))-x,height:clamp(Math.max(a.y,b.y))-y};}
export function validAnnotation(a:VisualAnnotation){const {x,y,width,height}=a.region;return typeof a.id==='string'&&!!a.id&&typeof a.note==='string'&&a.note.length<=2000&&[x,y,width,height].every(Number.isFinite)&&x>=0&&y>=0&&width>0&&height>0&&x+width<=1.000000001&&y+height<=1.000000001&& (a.tool===undefined||['rectangle','ellipse','lasso','brush','arrow','text'].includes(a.tool))&&(a.color===undefined||drawingColors.some(c=>c===a.color))&&(a.points===undefined||Array.isArray(a.points)&&a.points.length>=2&&a.points.length<=512&&a.points.every(p=>p&&Number.isFinite(p.x)&&Number.isFinite(p.y)&&p.x>=0&&p.x<=1&&p.y>=0&&p.y<=1))&&(!['lasso','brush','arrow'].includes(a.tool??'')||!!a.points);}
export function parseAnnotations(raw:string|null):VisualAnnotation[]{if(!raw)return [];const rows:unknown=JSON.parse(raw);if(!Array.isArray(rows)||rows.length>100||!rows.every(a=>a&&a.region&&validAnnotation(a))||new Set(rows.map(a=>a.id)).size!==rows.length)throw Error('Registro de anotaciones inválido.');return rows;}
export function loadAnnotations(r:EvidenceRecord){return parseAnnotations(localStorage.getItem('pf-visual-annotations:'+annotationKey(r)));}
export function saveAnnotations(r:EvidenceRecord,rows:VisualAnnotation[]){const raw=JSON.stringify(rows);parseAnnotations(raw);localStorage.setItem('pf-visual-annotations:'+annotationKey(r),raw);}
