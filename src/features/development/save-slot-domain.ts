import type {SnapshotManifest} from './snapshot-storage';
export function projectSlots(projectId:string,items:readonly SnapshotManifest[]){return items.filter(m=>m.projectId===projectId&&m.kind==='workspace'&&m.saveSlot===true&&m.files.length>0).sort((a,b)=>b.createdAt.localeCompare(a.createdAt)||b.id.localeCompare(a.id));}
