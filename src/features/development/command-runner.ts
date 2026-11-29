import type {Delivery,Workspace,CheckStatus} from './development.store';
import type {CommandJob} from './local-agent';
import type {CommandEvidence} from './test-center';
import {getTestPlan,recordTestRun} from './test-center';
export function assertCommandTarget(w:Workspace,d:Delivery,caseId:string){
 if(!w.deliveries.includes(d)||!d.appliedAt||d.abandonedAt||w.referenceNeedsReview||!w.binding?.handleId?.startsWith('agent:')||w.deliveries.some(x=>x!==d&&x.appliedAt&&x.appliedAt>=d.appliedAt!)||w.deliveries.some(x=>!x.appliedAt&&!x.abandonedAt)||w.lastRestore&&w.lastRestore.verifiedAt>=d.appliedAt||getTestPlan(d).cases.find(c=>c.id===caseId)?.kind!=='command')throw new Error('Selecciona la última entrega aplicada, sin entregas pendientes ni restauraciones posteriores, con la referencia y el agente disponibles.');
 return w.binding.handleId;
}
export function commandResult(job:CommandJob,inventoryMatched:boolean,includeOutput:boolean,requireReport=false):{status:CheckStatus;evidence:string;command:CommandEvidence}{
 if(job.state==='running'||!job.finishedAt||job.durationMs===null||!Number.isFinite(job.durationMs)||job.durationMs<0)throw new Error('La ejecución aún no tiene resultado final.');
 const report=job.testReport,summary=report?.summary;const reportConclusive=!requireReport&&!report||!!report?.complete&&!report.invalid&&!!summary&&summary.total>0&&report.cases.length===summary.total&&(['passed','failed','cancelled','skipped','todo'] as const).every(k=>report.cases.filter(c=>c.state===k).length===summary[k])&&(job.state==='passed'&&summary.success&&summary.passed===summary.total||job.state==='failed'&&!summary.success&&summary.failed>0);
 const status:CheckStatus=!inventoryMatched||!reportConclusive?'pending':job.state==='passed'&&job.exitCode===0?'passed':job.state==='failed'?'failed':'pending';
 const command:CommandEvidence={jobId:job.id,commandId:job.commandId,revision:job.revision,label:job.label,state:job.state,exitCode:job.exitCode,durationMs:job.durationMs,startedAt:job.startedAt,finishedAt:job.finishedAt,inventoryMatched,truncated:job.truncated,...(requireReport||report?{reportConclusive}: {})};
 let evidence=`Agente local · ${job.label} (${job.commandId})\nEjecución ${job.id} · ${job.state} · salida ${job.exitCode??'sin código'} · ${job.durationMs} ms.\n${inventoryMatched?'Inventario admitido coincide antes y después.':'Inventario o asociación no comprobados después de ejecutar: requiere revisión.'}\nEl código de salida no certifica la funcionalidad.`;
 if(requireReport||report)evidence+=`\nReporte de casos: ${summary?`${summary.passed}/${summary.total} correctos, ${summary.failed} fallidos, ${summary.skipped} omitidos, ${summary.todo} todo, ${summary.cancelled} cancelados.`:"sin resumen"}${reportConclusive?"":" No concluyente."}`;
 if(includeOutput){const excerpt=new TextDecoder().decode(new TextEncoder().encode(job.output).slice(0,2000));evidence+=`\nSalida parcial${job.truncated?' (truncada)':''}:\n${excerpt}`;}
 return {status,evidence,command};
}
export function recordCommandResult(w:Workspace,d:Delivery,caseId:string,job:CommandJob,inventoryMatched:boolean,includeOutput:boolean,requireReport=false){assertCommandTarget(w,d,caseId);const r=commandResult(job,inventoryMatched,includeOutput,requireReport);return recordTestRun(w,d.id,caseId,r.status,r.evidence,d,crypto.randomUUID(),new Date().toISOString(),r.command);}
