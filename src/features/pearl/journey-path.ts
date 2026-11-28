export interface JourneyPoint { x: number; y: number }
/** A rising, gently winding path; nodes and path share the same coordinate space. */
export function journeyPoints(count: number): JourneyPoint[] {
  if (count <= 0) return [];
  if (count === 1) return [{x:50,y:56}];
  return Array.from({length:count},(_,i)=>{
    const t=i/(count-1);
    return {x:10+80*t,y:76-53*t+5*Math.sin(t*Math.PI*4)};
  });
}
export function journeyPath(points: JourneyPoint[]): string {
  if (!points.length) return '';
  let path=`M${points[0].x} ${points[0].y}`;
  for(let i=1;i<points.length;i++){
    const a=points[i-1], b=points[i], dx=(b.x-a.x)*.57;
    path+=` C${a.x+dx} ${a.y} ${b.x-dx} ${b.y} ${b.x} ${b.y}`;
  }
  return path;
}
