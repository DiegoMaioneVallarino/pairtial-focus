export type StyleReference={id:string;name:string;src:string};
export type StyleDraft={notes:string;references:readonly StyleReference[]};
export type StyleDrafts=ReadonlyMap<string,StyleDraft>;
export const emptyStyleDraft:StyleDraft={notes:'',references:[]};
export const maxStyleReferences=6;
export const maxStyleReferenceBytes=2*1024*1024;
export function readStyleDraft(drafts:StyleDrafts,projectId:string):StyleDraft{return drafts.get(projectId)??emptyStyleDraft;}
export function updateStyleDraft(drafts:StyleDrafts,projectId:string,change:(draft:StyleDraft)=>StyleDraft):StyleDrafts{
 const next=change(readStyleDraft(drafts,projectId));const copy=new Map(drafts);
 if(!next.notes&&!next.references.length)copy.delete(projectId);else copy.set(projectId,next);return copy;
}
export function addStyleReference(draft:StyleDraft,reference:StyleReference):StyleDraft{
 if(draft.references.length>=maxStyleReferences)throw Error('Máximo de seis referencias por proyecto durante la sesión.');
 if(!/^data:image\/(png|jpeg|webp);base64,[A-Za-z0-9+/]+={0,2}$/.test(reference.src)||reference.src.length>Math.ceil(maxStyleReferenceBytes/3)*4+32)throw Error('Referencia no admitida o demasiado grande.');
 if(draft.references.some(r=>r.id===reference.id))return draft;
 return {...draft,references:[...draft.references,reference]};
}
export function removeStyleReference(draft:StyleDraft,id:string):StyleDraft{return {...draft,references:draft.references.filter(r=>r.id!==id)};}
