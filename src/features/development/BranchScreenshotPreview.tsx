import {useEffect,useLayoutEffect,useRef,useState} from 'react';
import {createPortal} from 'react-dom';
import {branchPreviewPosition} from './branch-preview-position';
import {Image} from 'lucide-react';
import {listEvidence,readEvidence} from './evidence-manager';
import {branchPreview} from './branch-preview';
export function BranchScreenshotPreview({projectId,deliveryId,favorite,label,anchor,viewport}:{projectId:string;deliveryId:string;favorite?:string;label:string;anchor:HTMLButtonElement;viewport:HTMLDivElement}){
 const panel=useRef<HTMLDivElement>(null);
 useLayoutEffect(()=>{const el=panel.current;if(!el)return;const place=()=>{const n=anchor.getBoundingClientRect(),v=viewport.getBoundingClientRect();el.style.visibility=n.right<=v.left||n.left>=v.right||n.bottom<=v.top||n.top>=v.bottom?'hidden':'visible';const p=branchPreviewPosition(n,{width:window.innerWidth,height:window.innerHeight},{width:el.offsetWidth,height:el.offsetHeight});el.style.left=`${p.left}px`;el.style.top=`${p.top}px`;};place();window.addEventListener('scroll',place,true);window.addEventListener('resize',place);const observer=new ResizeObserver(place);observer.observe(el);observer.observe(viewport);return()=>{window.removeEventListener('scroll',place,true);window.removeEventListener('resize',place);observer.disconnect();};},[anchor,viewport]);
 const [result,setResult]=useState<{url:string;title:string}|null>(null),[status,setStatus]=useState('Cargando captura…');
 useEffect(()=>{let disposed=false;let url:string|undefined;setResult(null);setStatus('Cargando captura…');void(async()=>{try{const records=await listEvidence(projectId);if(disposed)return;const capture=await branchPreview(projectId,deliveryId,records,favorite,readEvidence,()=>disposed);if(disposed)return;if(capture){url=URL.createObjectURL(capture.blob);setResult({url,title:capture.record.title});}else setStatus('Sin captura verificable');}catch{if(!disposed)setStatus('No se pudo leer la captura');}})();return()=>{disposed=true;if(url)URL.revokeObjectURL(url);};},[projectId,deliveryId,favorite]);
 return createPortal(<div ref={panel} className="pf-branch-preview" role="tooltip"><strong>{label}</strong>{result?<img src={result.url} alt={result.title} onError={()=>{setResult(null);setStatus('Captura no disponible');}}/>:<div className="pf-branch-preview-empty"><Image size={24}/><small>{status}</small></div>}</div>,document.body);
}
