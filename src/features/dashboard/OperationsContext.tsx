import {createContext,useContext,useEffect,useState,type ReactNode} from 'react';
import {useProjectsStore} from '../projects/projects.store';
import {readOperationsPreference,writeOperationsPreference,resolveProjectId} from './project-context';
const Context=createContext<{projectId:string|null;select:(id:string|null)=>void}>({projectId:null,select:()=>{}});
function readPreference(){try{return readOperationsPreference(localStorage);}catch{return null;}}
export function OperationsProvider({children}:{children:ReactNode}){
 const projects=useProjectsStore(s=>s.projects);const [requested,setRequested]=useState(readPreference);
 const projectId=resolveProjectId(projects,requested);
 useEffect(()=>{if(requested!==projectId)setRequested(projectId);try{writeOperationsPreference(localStorage,projectId);}catch{/* preference only */}},[requested,projectId]);
 return <Context.Provider value={{projectId,select:id=>setRequested(resolveProjectId(projects,id))}}>{children}</Context.Provider>;
}
export const useOperationsContext=()=>useContext(Context);
