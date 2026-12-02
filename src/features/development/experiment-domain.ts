import type {Workspace} from './development.store';
import type {Project} from '../projects/projects.types';
export interface ExperimentOrigin {projectId:string;slotId:string;createdAt:string}
/** Only registered, independently bound children of the exact saved state. */
export function experimentVariants(projectId:string,slotId:string,projects:readonly Project[],workspaces:Record<string,Workspace>){
 const root=workspaces[projectId]?.binding?.handleId;
 return projects.filter(p=>{const w=workspaces[p.id],o=w?.experimentOrigin,h=w?.binding?.handleId;return p.id!==projectId&&o?.projectId===projectId&&o.slotId===slotId&&!!h&&h!==root&&Object.entries(workspaces).filter(([,x])=>x.binding?.handleId===h).length===1;}).sort((a,b)=>workspaces[a.id].experimentOrigin!.createdAt.localeCompare(workspaces[b.id].experimentOrigin!.createdAt)||a.id.localeCompare(b.id));
}
