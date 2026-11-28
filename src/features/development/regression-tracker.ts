import type {CheckStatus,Delivery,Workspace} from './development.store';
import {getTestPlan,currentChecks,type TestCase,type TestRun} from './test-center';

export interface RegressionCell {deliveryId:string;key:string;definition:TestCase;legacy:boolean;status:CheckStatus;run?:TestRun;evidence:string}
export type RegressionState='regression'|'recovered'|'stable-pass'|'stable-fail'|'pending'|'new'|'removed'|'incomparable';
export interface RegressionRow {key:string;name:string;before?:RegressionCell;after?:RegressionCell;state:RegressionState;reason:string}
export const regressionLabels:Record<RegressionState,string>={regression:'Regresión',recovered:'Recuperada','stable-pass':'Correcta en ambas','stable-fail':'Fallo persistente',pending:'Sin conclusión',new:'Nueva prueba',removed:'Sin prueba en destino',incomparable:'No comparable'};
export function appliedHistory(w:Workspace):Delivery[]{return w.deliveries.filter(d=>!!d.appliedAt&&!d.abandonedAt).slice().sort((a,b)=>a.appliedAt!.localeCompare(b.appliedAt!));}
export function defaultComparison(w:Workspace,preferred?:string){const list=appliedHistory(w);const target=list.find(d=>d.id===preferred)??list.at(-1);const earlier=list.slice(0,target?list.indexOf(target):0);return {targetId:target?.id??'',baseId:[...earlier].reverse().find(d=>d.verifiedAt)?.id??earlier.at(-1)?.id??''};}
export function regressionCells(d:Delivery):RegressionCell[]{const p=getTestPlan(d),checks=currentChecks(p),latest=new Map(p.runs.map(r=>[r.caseId,r]));return p.cases.map((definition,i)=>{const legacy=!d.testPlan||definition.id.startsWith('legacy-')&&!!p.legacyChecks;return {deliveryId:d.id,key:legacy?`legacy:${d.id}:${definition.id}`:definition.id,definition,legacy,status:checks[i].status,run:latest.get(definition.id),evidence:checks[i].evidence};});}
function classify(before?:RegressionCell,after?:RegressionCell):Pick<RegressionRow,'state'|'reason'>{
 if(before?.legacy||after?.legacy)return {state:'incomparable',reason:'Registro heredado sin identidad comparable entre entregas.'};
 if(!before)return {state:'new',reason:'La prueba no estaba en el plan base.'};
 if(!after)return {state:'removed',reason:'La prueba no está en el plan de destino.'};
 const a=before.definition,b=after.definition;
 if(a.revision!==b.revision||a.name!==b.name||a.kind!==b.kind||a.instructions!==b.instructions||a.expected!==b.expected)return {state:'incomparable',reason:'Cambió la definición o sus criterios de aceptación.'};
 if(before.status==='pending'||after.status==='pending')return {state:'pending',reason:'Al menos uno de los resultados está pendiente.'};
 if(before.run?.source!==after.run?.source)return {state:'incomparable',reason:'La procedencia de los resultados es diferente.'};
 const ac=before.run?.command,bc=after.run?.command;
 if(before.run?.source==='agent'&&(!ac||!bc||!ac.inventoryMatched||!bc.inventoryMatched||ac.commandId!==bc.commandId||ac.revision!==bc.revision))return {state:'incomparable',reason:'Cambió el comando autorizado o no se comprobó el inventario.'};
 if(!before.evidence.trim()||!after.evidence.trim())return {state:'incomparable',reason:'Falta evidencia o motivo registrado en uno de los resultados.'};
 if(before.status==='passed'&&after.status==='failed')return {state:'regression',reason:'La prueba antes correcta ahora tiene un fallo registrado.'};
 if(before.status==='failed'&&after.status==='passed')return {state:'recovered',reason:'La prueba antes fallida ahora tiene un resultado correcto.'};
 return before.status==='passed'?{state:'stable-pass',reason:'Ambos resultados son correctos.'}:{state:'stable-fail',reason:'Ambos resultados son fallidos.'};
}
export function compareDeliveries(w:Workspace,baseId:string,targetId:string):RegressionRow[]{const list=appliedHistory(w),bi=list.findIndex(d=>d.id===baseId),ti=list.findIndex(d=>d.id===targetId);if(bi<0||ti<=bi)throw Error('Selecciona dos entregas aplicadas distintas, con la base anterior al destino.');const base=regressionCells(list[bi]),target=regressionCells(list[ti]);const left=new Map(base.map(c=>[c.key,c])),right=new Map(target.map(c=>[c.key,c]));return [...new Set([...left.keys(),...right.keys()])].map(key=>{const before=left.get(key),after=right.get(key);return {key,name:(after??before)!.definition.name,before,after,...classify(before,after)};});}
export function historyMatrix(deliveries:Delivery[]){const columns=deliveries.map(d=>({delivery:d,cells:new Map(regressionCells(d).map(c=>[c.key,c]))}));const keys=new Set(columns.flatMap(c=>[...c.cells.keys()]));return [...keys].map(key=>{const cells=columns.map(c=>c.cells.get(key));return {key,name:cells.filter(Boolean).at(-1)!.definition.name,cells};});}
export function regressionReport(w:Workspace,baseId:string,targetId:string){const rows=compareDeliveries(w,baseId,targetId);return {schema:1,baseId,targetId,scope:'Comparación de resultados registrados, no diagnóstico causal ni verificación del workspace actual.',rows:rows.map(({key,name,state,reason,before,after})=>({key,name,state,reason,before:before?{revision:before.definition.revision,status:before.status,runId:before.run?.id??null,source:before.run?.source??'legacy'}:null,after:after?{revision:after.definition.revision,status:after.status,runId:after.run?.id??null,source:after.run?.source??'legacy'}:null}))};}
