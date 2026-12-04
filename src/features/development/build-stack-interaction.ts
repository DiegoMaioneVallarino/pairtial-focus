export const STACK_DRAG_THRESHOLD=6;
export function stackDrag(startX:number,startScroll:number,x:number,maxScroll:number,dragging=false){
 const active=dragging||Math.abs(x-startX)>=STACK_DRAG_THRESHOLD;
 return {active,scroll:active?Math.max(0,Math.min(Math.max(0,maxScroll),startScroll+startX-x)):startScroll};
}
