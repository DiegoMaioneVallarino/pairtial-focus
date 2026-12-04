import type {Delivery} from './development.store';
import {currentChecks,getTestPlan} from './test-center';
// A projection of recorded manual criteria, never a new approval or a DNA inference.
export function humanReview(delivery?:Delivery){
 if(!delivery)return [];
 const plan=getTestPlan(delivery),checks=currentChecks(plan);
 return plan.cases.flatMap((c,i)=>c.kind==='manual'?[{id:c.id,name:c.name,instructions:c.instructions,expected:c.expected,status:checks[i].status,evidence:checks[i].evidence}]:[]);
}
