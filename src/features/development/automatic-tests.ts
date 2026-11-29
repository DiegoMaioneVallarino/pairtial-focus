import type {Delivery,Workspace} from './development.store';
import type {AuthorizedCommand,CommandJob,TestReport} from './local-agent';
import {getTestPlan} from './test-center';
import {recordCommandResult} from './command-runner';
export type AutomaticTestRecord={jobId:string;commandId:string;revision:string;finishedAt:string;state:'passed'|'failed'|'incomplete';inventoryMatched:boolean;summary:TestReport['summary'];complete:boolean;inventoryFingerprint?:string};
export function automaticCommand(commands:AuthorizedCommand[]){const eligible=commands.filter(c=>c.reporter==='node-test');if(eligible.length!==1)throw Error(eligible.length?'Hay varias suites automáticas autorizadas. Conserva una sola por raíz en la configuración externa.':'No hay una suite automática autorizada para esta raíz. Configura reporter: node-test en el agente.');return eligible[0];}
export function automaticTarget(w:Workspace,id:string){const d=w.deliveries.find(x=>x.id===id);if(!d?.appliedAt||d.abandonedAt||w.referenceNeedsReview||!w.binding?.handleId?.startsWith('agent:')||w.deliveries.some(x=>x!==d&&(x.appliedAt?x.appliedAt>=d.appliedAt!:!x.abandonedAt))||w.lastRestore&&w.lastRestore.verifiedAt>=d.appliedAt)throw Error('La entrega ya no es la última referencia aplicada y revisada.');return {d,handle:w.binding.handleId};}
export function testPaths(w:Workspace,d:Delivery){return w.baseline.filter(f=>/(^|\/)(tests?|__tests__)\//i.test(f.path)||/\.(?:test|spec)\.[cm]?[jt]sx?$/i.test(f.path)).map(f=>({path:f.path,changed:d.changes.some(c=>c.path===f.path&&(c.kind==='added'||c.kind==='modified'))}));}
export function automaticResult(job:CommandJob,matched:boolean):AutomaticTestRecord {
 if(job.state==='running'||!job.finishedAt)throw Error('La suite sigue en ejecución.');const r=job.testReport,s=r?.summary??null;
 const complete=!!r?.complete&&!r.invalid&&!!s&&s.total>0&&r.cases.length===s.total&&['passed','failed','cancelled','skipped','todo'].every(k=>r.cases.filter(c=>c.state===k).length===s[k as 'passed'|'failed'|'cancelled'|'skipped'|'todo']);
 const state=matched&&complete&&s?.success&&job.state==='passed'&&job.exitCode===0&&s.passed===s.total?'passed':matched&&complete&&job.state==='failed'&&job.exitCode!==0&&!s?.success&&!!s?.failed?'failed':'incomplete';
 return {jobId:job.id,commandId:job.commandId,revision:job.revision,finishedAt:job.finishedAt,state,inventoryMatched:matched,summary:s,complete};
}
export function saveAutomaticResult(w:Workspace,id:string,job:CommandJob,matched:boolean,inventoryFingerprint?:string){const {d}=automaticTarget(w,id);const result={...automaticResult(job,matched),inventoryFingerprint};if((d.automaticTests??[]).some(x=>x.jobId===job.id))throw Error('Ejecución ya registrada.');if((d.automaticTests??[]).length>=40)throw Error('Límite de ejecuciones automáticas de esta entrega.');let next=w;
 // Record incomplete attempts as pending, so older successful checks cannot mask them.
 if(getTestPlan(d).cases.some(c=>c.id==='automated'&&c.kind==='command'))next=recordCommandResult(w,d,'automated',job,matched,false,true);
 const deliveries=next.deliveries.map(x=>x.id===id?{...x,verifiedAt:null,automaticTests:[...(x.automaticTests??[]),result]}:x);if(new TextEncoder().encode(JSON.stringify(deliveries.map(x=>x.automaticTests??[]))).length>512*1024)throw Error('Límite de historial automático alcanzado.');return {...next,deliveries,...(!matched?{referenceNeedsReview:true}:{})};}
