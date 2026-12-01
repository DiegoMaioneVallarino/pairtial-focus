import type {Workspace} from './development.store';
import {latestAppliedDelivery} from './version-history';
import {userTestTarget} from './user-test';
export function creativeSelection(w:Workspace,id?:string|null){
 const applied=latestAppliedDelivery(w.deliveries);
 const selected=w.deliveries.find(d=>d.id===id)??applied??w.deliveries.at(-1);
 const restored=!!w.lastRestore&&(!applied?.appliedAt||w.lastRestore.verifiedAt>=applied.appliedAt);
 const current=!!selected&&selected.id===applied?.id&&!restored&&!w.referenceNeedsReview;
 let canTest=false;
 if(current&&selected)try{userTestTarget(w,selected.id);canTest=true;}catch{/* existing safety gates remain */}
 return {selected,current,canTest,restored};
}
