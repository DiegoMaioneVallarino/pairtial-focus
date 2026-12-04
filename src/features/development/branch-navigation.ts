export function centerBranchNode(node:{x:number;y:number},width:number,height:number,scrollWidth:number,scrollHeight:number){
 const clamp=(value:number,max:number)=>Math.max(0,Math.min(Math.max(0,max),value));
 return {left:clamp(node.x-width/2,scrollWidth-width),top:clamp(node.y-height/2,scrollHeight-height)};
}
