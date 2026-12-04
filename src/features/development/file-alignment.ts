import {safePath,type FileRecord} from './archive';
import {excludedPath,defaultExclusions} from './workspace-policy';
export type PlannedPath={path:string;kind:'file'|'directory'};
export type AlignmentState='present'|'missing'|'excluded'|'unknown'|'unplanned'|'conflict';
export type AlignmentRow=PlannedPath & {state:AlignmentState};
export function addPlannedPath(plan:readonly PlannedPath[],raw:string,kind:PlannedPath['kind']):PlannedPath[]{
 const path=safePath(raw.trim());
 if(path.length>512||path.split('/').length>32||/[<>"|?*]/.test(path))throw Error('Introduce una ruta relativa concreta, sin comodines.');
 if(plan.some(p=>p.path===path&&p.kind===kind))return [...plan];
 if(plan.length>=2500)throw Error('Límite de 2500 rutas diseñadas.');
 if(plan.some(p=>p.path.toLowerCase()===path.toLowerCase()||p.kind==='file'&&path.toLowerCase().startsWith(p.path.toLowerCase()+'/')||kind==='file'&&p.path.toLowerCase().startsWith(path.toLowerCase()+'/')))throw Error('La ruta colisiona con el diseño existente.');
 return [...plan,{path,kind}];
}
function entries(items:readonly PlannedPath[]){const map=new Map<string,PlannedPath>();for(const item of items){const parts=item.path.split('/');for(let i=1;i<parts.length;i++){const path=parts.slice(0,i).join('/');if(!map.has(path))map.set(path,{path,kind:'directory'});}map.set(item.path,item);}return map;}
export function compareFileAlignment(plan:readonly PlannedPath[],files:readonly FileRecord[],known:boolean,rules:readonly string[]=defaultExclusions){
 const designed=entries(plan),actual=entries(files.filter(f=>!excludedPath(f.path,rules)).map(f=>({path:f.path,kind:'file'})));
 const state=(p:PlannedPath):AlignmentState=>excludedPath(p.path,rules)?'excluded':!known?'unknown':actual.has(p.path)?actual.get(p.path)!.kind===p.kind?'present':'conflict':p.kind==='directory'?'unknown':'missing';
 const sorted=(rows:AlignmentRow[])=>rows.sort((a,b)=>a.path.localeCompare(b.path));
 return {designed:sorted([...designed.values()].map(p=>({...p,state:state(p)}))),actual:sorted([...actual.values()].map(p=>({...p,state:!known||!plan.length?'unknown':!designed.has(p.path)?'unplanned':designed.get(p.path)!.kind===p.kind?'present':'conflict'} as AlignmentRow)))};
}
