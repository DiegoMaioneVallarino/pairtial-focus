import {useEffect,useMemo,useState} from 'react';
import {useLedgerEntries} from '../ledger/ledger';
import {useProjectsStore} from '../projects/projects.store';
import {useDevelopmentStore} from '../development/development.store';
import {operationsStatistics} from './operations-statistics';
export function useOperationsStatistics(projectId?:string){
 const entries=useLedgerEntries(),projects=useProjectsStore(s=>s.projects),work=useDevelopmentStore(s=>s.projects);
 const [now,setNow]=useState(()=>Date.now());
 useEffect(()=>{const refresh=()=>setNow(Date.now());const timer=window.setInterval(refresh,30000);window.addEventListener('focus',refresh);return()=>{window.clearInterval(timer);window.removeEventListener('focus',refresh);};},[]);
 return useMemo(()=>operationsStatistics(entries,projects,work,projectId,new Date(Math.max(now,Date.now()))),[entries,projects,work,projectId,now]);
}
