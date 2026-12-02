import type {VisualAnnotation} from './visual-annotations';
export function AnnotationMark({a,index,selected=false}:{a:VisualAnnotation;index:number;selected?:boolean}){
 const r=a.region,x=r.x*1000,y=r.y*1000,w=r.width*1000,h=r.height*1000,c=a.color??'#ffa45c',points=a.points??[],first=points[0],last=points.at(-1),poly=points.map(p=>`${p.x*1000},${p.y*1000}`).join(' ');
 const stroke={stroke:c,strokeWidth:selected?3:2,vectorEffect:'non-scaling-stroke' as const,strokeLinecap:'round' as const,strokeLinejoin:'round' as const};
 let mark;
 switch(a.tool){case 'ellipse':mark=<ellipse cx={x+w/2} cy={y+h/2} rx={w/2} ry={h/2} fill={c} fillOpacity=".08" {...stroke}/>;break;
 case 'lasso':mark=<polygon points={poly} fill={c} fillOpacity=".12" strokeDasharray="6 4" {...stroke}/>;break;
 case 'brush':mark=<polyline points={poly} fill="none" {...stroke}/>;break;
 case 'arrow':{if(!first||!last)break;const dx=(last.x-first.x)*1000,dy=(last.y-first.y)*1000,angle=Math.atan2(dy,dx),ex=last.x*1000,ey=last.y*1000;mark=<g><line x1={first.x*1000} y1={first.y*1000} x2={ex} y2={ey} {...stroke}/><path d={`M ${ex-24*Math.cos(angle-.5)} ${ey-24*Math.sin(angle-.5)} L ${ex} ${ey} L ${ex-24*Math.cos(angle+.5)} ${ey-24*Math.sin(angle+.5)}`} fill="none" {...stroke}/></g>;break;}
 case 'text':mark=<g><rect x={x} y={y} width={Math.max(w,80)} height={Math.max(h,40)} rx="7" fill="#292631" fillOpacity=".85" {...stroke}/><svg x={x+8} y={y+4} width={Math.max(w-16,64)} height={Math.max(h-8,32)} overflow="hidden"><text x="0" y="24" fontSize="24" fill={c}>{(a.note||'Texto').split('\n').slice(0,20).map((line,i)=><tspan key={i} x="0" dy={i===0?0:29}>{line}</tspan>)}</text></svg></g>;break;
 default:mark=<rect x={x} y={y} width={w} height={h} rx="8" fill={c} fillOpacity={selected ? .12 : .025} {...stroke}/>;
 }
 return <g>{mark}<text x={Math.min(970,x+8)} y={Math.min(990,y+30)} fontSize="28" fill={c} stroke="#30251d" strokeWidth=".5">{index+1}</text></g>;
}
