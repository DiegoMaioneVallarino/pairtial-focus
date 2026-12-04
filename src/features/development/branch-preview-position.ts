export function branchPreviewPosition(node:{left:number;right:number;top:number;bottom:number},screen:{width:number;height:number},panel:{width:number;height:number}){
 const gap=8,margin=8;
 const left=Math.max(margin,Math.min(screen.width-panel.width-margin,(node.left+node.right-panel.width)/2));
 const above=node.top-panel.height-gap;
 const top=Math.max(margin,Math.min(screen.height-panel.height-margin,above>=margin?above:node.bottom+gap));
 return {left,top};
}
