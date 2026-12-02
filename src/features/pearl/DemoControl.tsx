import { useEffect } from 'react';
import { FlaskConical } from 'lucide-react';
import { DEMO_KEY, hasPearlDemo, isDemoId, loadPearlDemo, removePearlDemo } from './pearl-demo';
import { useProjectsStore } from '../projects/projects.store';
import { useActivityStore } from '../activity/activity.store';
export function DemoControl({initialize=true}:{initialize?:boolean}={}){
 const projects=useProjectsStore(s=>s.projects), sessions=useActivityStore(s=>s.sessions), timer=useActivityStore(s=>s.activeTimer);
 const active=projects.some(p=>isDemoId(p.id))||sessions.some(s=>isDemoId(s.id))||!!timer?.demo;
 useEffect(()=>{if(!initialize)return;try{if(localStorage.getItem(DEMO_KEY)===null){loadPearlDemo();localStorage.setItem(DEMO_KEY,'loaded');}}catch{ /* Storage unavailable: leave current records untouched. */ }},[initialize]);
 return <button type="button" className={`pf-demo-control ${active?'is-demo':''}`} title={active?'Retirar únicamente registros de demostración':'Cargar datos ficticios'} onClick={()=>{if(active||hasPearlDemo()){removePearlDemo();localStorage.setItem(DEMO_KEY,'removed');}else{loadPearlDemo();localStorage.setItem(DEMO_KEY,'loaded');}}}><FlaskConical size={14}/>{active?'Demo activa · retirar':'Cargar demo'}</button>;
}
