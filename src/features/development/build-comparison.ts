import type {Delivery} from './development.store';
import {galleryDecision} from './build-gallery';
export const MAX_COMPARISON_PIXELS=8_000_000;
export function comparePixels(a:Uint8ClampedArray,b:Uint8ClampedArray,width:number,height:number){
 const total=width*height;if(!Number.isSafeInteger(width)||!Number.isSafeInteger(height)||width<1||height<1||total>MAX_COMPARISON_PIXELS||a.length!==total*4||b.length!==a.length)throw Error('Dimensiones incompatibles o demasiado grandes.');
 const mask=new Uint8ClampedArray(a.length);let changed=0;
 for(let i=0;i<a.length;i+=4){const different=a[i]!==b[i]||a[i+1]!==b[i+1]||a[i+2]!==b[i+2]||a[i+3]!==b[i+3];if(different){changed++;mask.set([235,129,67,255],i);}else{const gray=Math.round((a[i]+a[i+1]+a[i+2])/3);mask.set([gray,gray,gray,110],i);}}
 return {mask,changed,total,percent:changed/total*100};
}
export function comparisonSummary(d:Delivery){return {intention:d.intention||'Sin intención registrada',decision:galleryDecision(d),checks:d.checks??[],automatic:d.automaticTests?.at(-1),receipt:d.gitReceipts?.at(-1),changes:(d.changes??[]).length};}
export function comparisonPair(rows:readonly Delivery[],selectedId:string){const index=rows.findIndex(d=>d.id===selectedId);if(index<0||rows.length<2)return undefined;return index>0?[rows[index-1].id,selectedId] as const:[selectedId,rows[1].id] as const;}
