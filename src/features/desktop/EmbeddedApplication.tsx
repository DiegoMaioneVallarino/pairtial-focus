import {useEffect,useRef,useState} from 'react';
import {desktopBridge} from './bridge';
import {fullViewport} from '../development/application-viewer';
export function EmbeddedApplication({url,onReady,onError,device,parallel=false}:{url:string;onReady:(id:string|null)=>void;onError:(message:string)=>void;device:'desktop'|'tablet'|'mobile';parallel?:boolean}){
 const viewport=useRef<HTMLDivElement>(null),callbacks=useRef({onReady,onError});callbacks.current={onReady,onError};
 const [ready,setReady]=useState(false);
 useEffect(()=>{const bridge=desktopBridge(),el=viewport.current;if(!bridge||!el)return;let disposed=false,opened=false,frame=0,pending=false,last='';const id=crypto.randomUUID();setReady(false);
  function bounds(){const r=el!.getBoundingClientRect();const points=[[r.left+1,r.top+1],[r.right-1,r.top+1],[r.left+1,r.bottom-1],[r.right-1,r.bottom-1],[r.x+r.width/2,r.y+r.height/2]];const visible=!document.hidden&&points.every(([x,y])=>{const hit=document.elementFromPoint(x,y);return !!hit&&el!.contains(hit);});return fullViewport({x:r.x,y:r.y,width:r.width,height:r.height},window.innerWidth,window.innerHeight,visible);}
  async function tick(){if(disposed)return;const rect=bounds(),key=JSON.stringify(rect);if(!pending&&key!==last){if(!opened&&!rect.width){frame=requestAnimationFrame(()=>void tick());return;}pending=true;try{if(!opened){await bridge!.previewOpen({id,url,rect,parallel});if(disposed){await bridge!.previewClose(id);return;}opened=true;setReady(true);callbacks.current.onReady(id);}else {await bridge!.previewResize(id,rect);callbacks.current.onReady(rect.width?id:null);}last=key;}catch(e){if(!disposed){callbacks.current.onReady(null);callbacks.current.onError(String(e));setReady(false);}void bridge!.previewClose(id).catch(()=>{});return;}finally{pending=false;}}if(!disposed)frame=requestAnimationFrame(()=>void tick());}
  const visibility=()=>{if(document.hidden&&opened){last='';callbacks.current.onReady(null);void bridge.previewResize(id,{x:0,y:0,width:0,height:0}).catch(()=>{});}};document.addEventListener('visibilitychange',visibility);void tick();return()=>{document.removeEventListener('visibilitychange',visibility);disposed=true;cancelAnimationFrame(frame);callbacks.current.onReady(null);void bridge.previewClose(id).catch(()=>{});};
 },[url,parallel]);
 return <div className={`pf-live-viewport ${device}`} ref={viewport}>{!ready&&<span>Abriendo aplicación local… Mantén el lienzo visible.</span>}</div>;
}
