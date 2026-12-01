import type {Delivery} from './development.store';
import type {UserTestSession} from './user-test';
// Only historical human-approved sessions, never infer a version from a filename.
export function previousCaptureSessions(deliveries:readonly Delivery[],currentId:string,current:UserTestSession){
 const before=Date.parse(current.startedAt);if(!Number.isFinite(before))return [];
 return deliveries.filter(d=>d.id!==currentId).flatMap(d=>(d.userTests??[]).filter(s=>s.state==='approved'&&s.evidenceIds.length&&s.finishedAt&&Number.isFinite(Date.parse(s.finishedAt))&&Date.parse(s.finishedAt)<=before).map(s=>({deliveryId:d.id,version:d.version,session:s}))).sort((a,b)=>Date.parse(b.session.finishedAt!)-Date.parse(a.session.finishedAt!));
}
