import type {Delivery} from './development.store';
import {currentChecks,getTestPlan} from './test-center';
// A projection of recorded manual criteria, never a new approval or a DNA inference.
export function humanReview(delivery?:Delivery){
 if(!delivery)return [];
 const plan=getTestPlan(delivery),checks=currentChecks(plan);
 return plan.cases.flatMap((c,i)=>c.kind==='manual'?[{id:c.id,name:c.name,instructions:c.instructions,expected:c.expected,status:checks[i].status,evidence:checks[i].evidence}]:[]);
}

// Only manual criteria may be recorded here. The existing Test Center owns the journal.
import type {Workspace,CheckStatus} from './development.store';
import {recordTestRun} from './test-center';
export function recordHumanReview(w:Workspace,d:Delivery,caseId:string,status:CheckStatus,evidence:string,id?:string,now?:string){
 if(!getTestPlan(d).cases.some(c=>c.id===caseId&&c.kind==='manual'))throw Error('El criterio no es una prueba manual de esta entrega.');
 return recordTestRun(w,d.id,caseId,status,evidence,d,id,now);
}
