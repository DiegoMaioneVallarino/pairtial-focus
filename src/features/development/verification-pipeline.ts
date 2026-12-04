import type {Change} from './archive';
export type PipelinePhase='reading'|'mapping'|'compared'|'applying'|'recorded'|'received'|'discarded'|'interrupted';
export function pipelineFiles(changes?:readonly Change[]){
 if(!changes)return null;
 return {total:changes.length,changed:changes.filter(c=>c.kind==='added'||c.kind==='modified').length,identical:changes.filter(c=>c.kind==='unchanged').length,preserved:changes.filter(c=>c.kind==='missing').length};
}
export function pipelineSteps(phase:PipelinePhase){
 const compared=['compared','applying','recorded','received','discarded'].includes(phase);
 return [
 {label:'Importar',state:phase==='reading'?'active':phase==='interrupted'?'unknown':'done'},
 {label:'Comparar archivos',state:compared?'done':phase==='mapping'?'active':'pending'},
 {label:'Contrastar ADN',state:'unavailable'},
 {label:'Verificar',state:'unavailable'},
 {label:'Contrato',state:'unavailable'},
 ] as const;
}
