import type {DnaDocumentId} from './project-dna';
export type DnaDrafts = ReadonlyMap<string, ReadonlyMap<DnaDocumentId,string>>;
export function readDnaDraft(drafts:DnaDrafts,projectId:string,id:DnaDocumentId):string {
 return drafts.get(projectId)?.get(id)??'';
}
export function writeDnaDraft(drafts:DnaDrafts,projectId:string,id:DnaDocumentId,text:string):DnaDrafts {
 const next=new Map(drafts);
 const documents=new Map(next.get(projectId));
 if(text==='')documents.delete(id);else documents.set(id,text);
 if(documents.size)next.set(projectId,documents);else next.delete(projectId);
 return next;
}
