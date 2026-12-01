import type { AgentRoot } from '../development/local-agent';
/** Compare exact bindings, never infer ownership from names or paths. */
export interface CatalogWorkspace {binding?:{handleId?:string;rootName:string};setup?:{managed?:boolean}}
export function repositoryCatalog(roots:readonly AgentRoot[],projectIds:readonly string[],workspaces:Record<string,CatalogWorkspace>,connected:boolean){
 const ids=new Set(projectIds),managed=roots.filter(r=>r.managed===true),byHandle=new Map(managed.map(r=>['agent:'+r.id,r]));
 const claims=new Map<string,string[]>();
 for(const [id,w] of Object.entries(workspaces)){const handle=w.binding?.handleId;if(handle?.startsWith('agent:'))claims.set(handle,[...(claims.get(handle)??[]),id]);}
 const unregistered:AgentRoot[]=[],orphans:{root:AgentRoot;projectId:string}[]=[],conflicts:{root:AgentRoot;projectIds:string[]}[]=[];
 if(connected)for(const root of managed){const owners=claims.get('agent:'+root.id)??[];if(!owners.length)unregistered.push(root);else if(owners.length>1)conflicts.push({root,projectIds:owners});else if(!ids.has(owners[0]))orphans.push({root,projectId:owners[0]});}
 const missing=connected?projectIds.filter(id=>{const w=workspaces[id];return w?.setup?.managed===true&&!!w.binding?.handleId?.startsWith('agent:')&&!byHandle.has(w.binding!.handleId!);}):[];
 return {unregistered,orphans,conflicts,missing};
}
