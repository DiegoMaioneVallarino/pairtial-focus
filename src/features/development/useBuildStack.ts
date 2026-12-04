import {useRef,useState,type PointerEvent,type MouseEvent,type KeyboardEvent} from 'react';
import {stackDrag} from './build-stack-interaction';
export function useBuildStack(enabled:boolean,selector="button.pf-creative-build:not(:disabled)"){
 const drag=useRef<{id:number;x:number;scroll:number;active:boolean}|null>(null);
 const suppress=useRef(false);
 const [dragging,setDragging]=useState(false);
 function onPointerDown(e:PointerEvent<HTMLDivElement>){
  if(!enabled||!e.isPrimary||e.button!==0||e.pointerType==='touch')return;
  suppress.current=false;drag.current={id:e.pointerId,x:e.clientX,scroll:e.currentTarget.scrollLeft,active:false};
 }
 function onPointerMove(e:PointerEvent<HTMLDivElement>){
  const d=drag.current;if(!d||d.id!==e.pointerId)return;
  if(!enabled||!(e.buttons&1)){finish(e);return;}
  const el=e.currentTarget,r=stackDrag(d.x,d.scroll,e.clientX,el.scrollWidth-el.clientWidth,d.active);
  if(!r.active)return;
  if(!d.active){d.active=true;setDragging(true);el.setPointerCapture(e.pointerId);}
  el.scrollLeft=r.scroll;e.preventDefault();
 }
 function finish(e:PointerEvent<HTMLDivElement>){
  const d=drag.current;if(!d||d.id!==e.pointerId)return;
  suppress.current=d.active;drag.current=null;setDragging(false);
  if(e.currentTarget.hasPointerCapture(e.pointerId))e.currentTarget.releasePointerCapture(e.pointerId);
 }
 function onClickCapture(e:MouseEvent<HTMLDivElement>){
  if(suppress.current&&e.detail!==0){suppress.current=false;e.preventDefault();e.stopPropagation();}
 }
 function onKeyDown(e:KeyboardEvent<HTMLDivElement>){
  if(!enabled||!['ArrowLeft','ArrowRight','Home','End'].includes(e.key))return;
  const cards=Array.from(e.currentTarget.querySelectorAll<HTMLButtonElement>(selector));
  const index=cards.indexOf(e.target as HTMLButtonElement);if(index<0)return;
  const next=e.key==='Home'?0:e.key==='End'?cards.length-1:Math.max(0,Math.min(cards.length-1,index+(e.key==='ArrowRight'?1:-1)));
  e.preventDefault();cards[next]?.focus();cards[next]?.click();
 }
 return {dragging,handlers:{onPointerDown,onPointerMove,onPointerUp:finish,onPointerCancel:finish,onLostPointerCapture:finish,onPointerLeave:(e:PointerEvent<HTMLDivElement>)=>{if(!drag.current?.active)finish(e);},onClickCapture,onKeyDown}};
}
