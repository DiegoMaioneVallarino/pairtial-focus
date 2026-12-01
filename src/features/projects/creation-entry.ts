import type {Workspace} from '../development/development.store';
export type CreationOrigin='new'|'existing'|'local'|'github';
export function availableLocalRoots<T extends {id:string;name:string}>(roots:readonly T[],handles:readonly (string|undefined)[]){const used=new Set(handles);return roots.filter(r=>!used.has('agent:'+r.id));}
export function initialViewerTarget(w:Workspace,handle:string){if(w.deliveries.length||w.referenceNeedsReview||w.lastRestore||!w.baseline.length||w.binding?.handleId!==handle||!handle.startsWith('agent:'))throw Error('La referencia inicial ya no está disponible.');return true;}
// One-shot, in-memory consent; never replayed by browser reload or history.
const tickets=new Set<string>();
export function requestInitialLaunch(id:string){tickets.add(id);}
export function consumeInitialLaunch(id:string){return tickets.delete(id);}
