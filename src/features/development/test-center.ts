import type { Check, CheckStatus, Delivery, Workspace } from './development.store';

export type TestKind = 'manual' | 'command';
export interface TestCase { id:string; revision:number; name:string; kind:TestKind; instructions:string; expected:string; archived?:boolean }
export interface TestRun { id:string; caseId:string; recordedAt:string; status:CheckStatus; evidence:string; source:'manual'|'agent'; command?:CommandEvidence }
export interface CommandEvidence {jobId:string;commandId:string;revision:string;label:string;state:'passed'|'failed'|'cancelled'|'timeout'|'error';exitCode:number|null;durationMs:number;startedAt:string;finishedAt:string;inventoryMatched:boolean;truncated:boolean;reportConclusive?:boolean}
export interface DeliveryTestPlan { cases:TestCase[]; runs:TestRun[]; legacyChecks?:Check[] }
export const MAX_TEST_CASES=40, MAX_TEST_RUNS=200, MAX_TEST_BYTES=512*1024;
const defaults:TestCase[]=[
 {id:'build',revision:1,name:'Compilación',kind:'command',instructions:'Ejecutar el comando de compilación del proyecto en la carpeta correcta.',expected:'La compilación termina sin errores.'},
 {id:'automated',revision:1,name:'Pruebas automáticas',kind:'command',instructions:'Ejecutar la suite de pruebas configurada para el proyecto.',expected:'Todas las pruebas requeridas pasan.'},
 {id:'functional',revision:1,name:'Validación funcional',kind:'manual',instructions:'Abrir la aplicación y comprobar las funcionalidades de la entrega según sus criterios de aceptación.',expected:'Las funcionalidades se comportan como se especificó.'}
];
export function testCatalog(w:Workspace):TestCase[]{return w.testCatalog??defaults.map(c=>({...c}));}
function bounded(text:string,max:number,label:string){const value=text.trim();if(!value||new TextEncoder().encode(value).length>max)throw new Error(`${label}: introduce texto no vacío de hasta ${max} bytes.`);return value;}
function budget(w:Workspace){const data={catalog:w.testCatalog,plans:w.deliveries.map(d=>d.testPlan??null)};if(new TextEncoder().encode(JSON.stringify(data)).length>MAX_TEST_BYTES)throw new Error('Límite de almacenamiento de pruebas alcanzado (512 KiB por proyecto). No se eliminó el historial.');return w;}
export function saveTestCase(w:Workspace,input:Pick<TestCase,'name'|'kind'|'instructions'|'expected'>,id:string,expectedRevision?:number):Workspace{
 const catalog=testCatalog(w),previous=catalog.find(c=>c.id===id);
 if(!id||previous&&previous.revision!==expectedRevision||!previous&&expectedRevision!==undefined)throw new Error('La definición cambió. Abre de nuevo la prueba.');
 if(!previous&&catalog.length>=MAX_TEST_CASES)throw new Error('Límite de 40 definiciones por proyecto.');
 if(input.kind!=='manual'&&input.kind!=='command')throw new Error('Tipo de prueba inválido.');
 const name=bounded(input.name,160,'Nombre');if(catalog.some(c=>c.id!==id&&c.name.toLowerCase()===name.toLowerCase()))throw new Error('Ya existe una prueba con ese nombre.');
 const next:TestCase={id,revision:(previous?.revision??0)+1,name,kind:input.kind,instructions:bounded(input.instructions,4096,'Instrucciones'),expected:bounded(input.expected,2048,'Resultado esperado'),archived:previous?.archived};
 return budget({...w,testCatalog:previous?catalog.map(c=>c.id===id?next:c):[...catalog,next]});
}
export function setTestArchived(w:Workspace,id:string,revision:number,archived:boolean):Workspace{
 const catalog=testCatalog(w),c=catalog.find(x=>x.id===id);if(!c||c.revision!==revision)throw new Error('La prueba cambió. Vuelve a abrirla.');
 if(archived&&!c.archived&&catalog.filter(x=>!x.archived).length<=1)throw new Error('Conserva al menos una prueba activa.');
 if(!!c.archived===archived)return w;
 return budget({...w,testCatalog:catalog.map(x=>x.id===id?{...x,archived,revision:x.revision+1}:x)});
}
export function createTestPlan(w:Workspace):DeliveryTestPlan{return {cases:testCatalog(w).filter(c=>!c.archived).map(c=>({...c})),runs:[]};}
export function legacyTestPlan(d:Delivery):DeliveryTestPlan{
 return {cases:d.checks.map((c,i)=>({id:`legacy-${i}`,revision:1,name:c.name,kind:'manual',instructions:'Prueba heredada: no se registraron instrucciones históricas.',expected:'Resultado esperado no registrado.',})),runs:[],legacyChecks:d.checks.map(c=>({...c}))};
}
export function getTestPlan(d:Delivery):DeliveryTestPlan{return d.testPlan??legacyTestPlan(d);}
export function currentChecks(plan:DeliveryTestPlan):Check[]{
 const latest=new Map(plan.runs.map(r=>[r.caseId,r]));return plan.cases.map((c,i)=>{const r=latest.get(c.id),legacy=plan.legacyChecks?.[i];return {name:c.name,status:r?.status??legacy?.status??'pending',evidence:r?.evidence??legacy?.evidence??''};});
}
export function canDeclareValidation(d:Delivery):boolean{return !!d.appliedAt&&!d.abandonedAt&&d.checks.length>0&&d.checks.every(c=>c.status==='passed'&&c.evidence.trim());}
export function recordTestRun(w:Workspace,deliveryId:string,caseId:string,status:CheckStatus,evidence:string,expectedDelivery:Delivery,id:string=crypto.randomUUID(),now=new Date().toISOString(),command?:CommandEvidence):Workspace{
 const d=w.deliveries.find(x=>x.id===deliveryId);if(!d||d!==expectedDelivery)throw new Error('La entrega cambió. Revisa antes de registrar.');
 if(!d.appliedAt||d.abandonedAt)throw new Error('Solo se registran resultados de entregas aplicadas y no descartadas.');
 const plan=getTestPlan(d);if(!plan.cases.some(c=>c.id===caseId))throw new Error('La prueba no pertenece al plan de esta entrega.');
 if(!['pending','passed','failed'].includes(status))throw new Error('Resultado inválido.');
 if(plan.runs.length>=MAX_TEST_RUNS||!id||plan.runs.some(r=>r.id===id))throw new Error('Límite de intentos o identificador duplicado.');
 if(command){if(plan.cases.find(c=>c.id===caseId)?.kind!=='command'||plan.runs.some(r=>r.command?.jobId===command.jobId)||status!==(command.inventoryMatched&&command.reportConclusive!==false?(command.state==='passed'&&command.exitCode===0?'passed':command.state==='failed'?'failed':'pending'):'pending'))throw new Error('Resultado de comando incompatible o duplicado.');}
 const run:TestRun={id,caseId,status,evidence:bounded(evidence,4096,'Evidencia o motivo'),recordedAt:now,source:command?'agent':'manual',...(command?{command}:{})};
 const testPlan={...plan,runs:[...plan.runs,run]};
 return budget({...w,deliveries:w.deliveries.map(x=>x.id===deliveryId?{...x,testPlan,checks:currentChecks(testPlan),verifiedAt:null}:x)});
}
export function declareValidation(w:Workspace,delivery:Delivery,now=new Date().toISOString()):Workspace{
 const d=w.deliveries.find(x=>x.id===delivery.id);if(d!==delivery||!canDeclareValidation(delivery)||delivery.verifiedAt)throw new Error('La entrega cambió o aún no cumple las pruebas requeridas.');
 return {...w,deliveries:w.deliveries.map(x=>x.id===d.id?{...x,verifiedAt:now}:x)};
}
export function attachTestPlan(w:Workspace,d:Delivery):Workspace{
 const testPlan=createTestPlan(w);if(!testPlan.cases.length)throw new Error('El catálogo no contiene pruebas activas.');
 return budget({...w,deliveries:[...w.deliveries,{...d,testPlan,checks:currentChecks(testPlan)}]});
}
