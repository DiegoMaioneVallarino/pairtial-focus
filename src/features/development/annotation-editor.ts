import type {VisualAnnotation} from './visual-annotations';
// Keep legacy colors readable; only these three are presented in the primary palette.
export const annotationPalette=['#e57878','#e5b94f','#75a9dc'] as const;
export function eraseAnnotation(rows:VisualAnnotation[],id:string|null|undefined):VisualAnnotation[]{
 if(!id||!rows.some(a=>a.id===id))return rows;
 return rows.filter(a=>a.id!==id);
}
