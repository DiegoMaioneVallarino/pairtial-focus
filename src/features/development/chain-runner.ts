import type {SnapshotManifest} from './snapshot-storage';
export type RunRow={snapshotId:string;version:string;position:number;full:boolean;state:'queued'|'applying'|'applied'|'testing'|'tested'|'test-error'|'error'|'blocked'|'skipped'|'test-ignored';deliveryId?:string;error?:string;commitState?:'committing'|'committed'|'blocked';commitHash?:string;commitError?:string};
export type ChainRun={schema:1;chainId:string;rootId:string;testEach:boolean;onError:'ask'|'skip';rows:RunRow[];git?:{branch:string;initialHead:string;pushRequested:boolean;publishedHead?:string}};
export function makeRun(items:SnapshotManifest[],rootId:string,testEach:boolean,onError:ChainRun['onError']):ChainRun{
 const sorted=[...items].sort((a,b)=>(a.chain?.position??0)-(b.chain?.position??0));const id=sorted[0]?.chain?.chainId;
 if(!id||!rootId||!sorted.length||sorted.length>100||sorted.some((m,i)=>!m.chain||m.chain.chainId!==id||m.projectId!==sorted[0].projectId||!m.version||!Number.isSafeInteger(m.chain.position)||m.chain.position<=0||(i>0&&m.chain.position===sorted[i-1].chain!.position))||new Set(sorted.map(m=>m.id)).size!==sorted.length)throw Error('Cadena no válida.');
 return {schema:1,chainId:id,rootId,testEach,onError,rows:sorted.map(m=>({snapshotId:m.id,version:m.version!,position:m.chain!.position,full:m.chain!.full,state:'queued'}))};
}
export const terminal=(r:RunRow)=>['tested','skipped','test-ignored'].includes(r.state)||r.state==='applied';
export function nextRunRow(run:ChainRun){return run.rows.findIndex(r=>!runTerminal(run,r));}
export const runTerminal=(run:ChainRun,r:RunRow)=>terminal(r)&&(!run.git||r.state==='skipped'||r.commitState==='committed');
export const expectedHead=(run:ChainRun)=>run.rows.filter(r=>r.commitState==='committed').at(-1)?.commitHash??run.git?.initialHead;
function numericGap(a:string,b:string){const parse=(s:string)=>/^v?(\d+(?:\.\d+){1,4})$/i.exec(s.trim())?.[1].split('.').map(Number);const x=parse(a),y=parse(b);return !!x&&!!y&&x.length===y.length&&x.slice(0,-1).join('.')===y.slice(0,-1).join('.')&&y.at(-1)!-x.at(-1)!>1;}
export function missingBase(run:ChainRun,i:number){const r=run.rows[i];return !r.full&&(r.position!==(i?run.rows[i-1].position+1:1)||(i>0&&(run.rows[i-1].state==='skipped'||numericGap(run.rows[i-1].version,r.version))));}
export function recoverInterrupted(run:ChainRun):ChainRun{return {...run,rows:run.rows.map(r=>r.commitState==='committing'?{...r,commitState:'blocked',commitError:'Commit interrumpido; inspecciona Git antes de reintentar.'}:r.state==='applying'||r.state==='testing'?{...r,state:'blocked',error:'Ejecución interrumpida. Comprueba el inventario, historial y procesos antes de resolver.'}:r)};}
export function ignoreRunError(run:ChainRun,i:number):ChainRun{const r=run.rows[i];if(!r||!['error','test-error'].includes(r.state))throw Error('No se puede omitir una escritura o ejecución incierta.');return {...run,rows:run.rows.map((x,j)=>i===j?{...x,state:r.state==='test-error'?'test-ignored':'skipped'}:x)};}
export type RunAdapter={prepare:(row:RunRow)=>Promise<()=>Promise<string>>;test:(id:string)=>Promise<'passed'|'failed'|'incomplete'>;verify:()=>Promise<void>;gitStart?:()=>Promise<{branch:string;head:string}>;gitCheck?:(run:ChainRun,clean:boolean)=>Promise<void>;commit?:(run:ChainRun,row:RunRow)=>Promise<string>;gitReconcile?:(run:ChainRun,row:RunRow)=>Promise<string|undefined>;reconcile?:(row:RunRow)=>Promise<{deliveryId?:string;state:'queued'|'applied'|'skipped'}>};
/** Persist transitions before side effects. Ambiguous side effects are never auto-retried. */
export async function executeRun(initial:ChainRun,adapter:RunAdapter,publish:(run:ChainRun)=>void,stop:()=>boolean=()=>false){
 let run=initial;const change=(i:number,patch:Partial<RunRow>)=>{run={...run,rows:run.rows.map((r,j)=>j===i?{...r,...patch}:r)};publish(run);};
 for(let i=0;i<run.rows.length;i++){
  if(stop())break;let r=run.rows[i];if(runTerminal(run,r))continue;if(r.commitState==='blocked'||r.commitState==='committing')break;if(['blocked','applying','testing'].includes(r.state))break;
  if(r.state==='error'||r.state==='test-error')break;
  if(!r.deliveryId&&missingBase(run,i)){change(i,{state:'error',error:'Falta una base intermedia para esta entrega parcial.'});break;}
  if(!r.deliveryId){let apply:()=>Promise<string>;try{await adapter.verify();if(run.git){if(!adapter.gitCheck)throw Error('Git no disponible.');await adapter.gitCheck(run,true);}}catch(e){change(i,{state:'blocked',error:String(e)});break;}try{apply=await adapter.prepare(r);}catch(e){change(i,{state:run.onError==='skip'?'skipped':'error',error:String(e)});if(run.onError==='skip')continue;break;}
   change(i,{state:'applying',error:undefined});try{const id=await apply();await adapter.verify();change(i,{deliveryId:id,state:run.testEach?'queued':'applied'});}catch(e){change(i,{state:'blocked',error:String(e)});break;}}
  r=run.rows[i];if(run.testEach&&r.deliveryId&&!terminal(r)){change(i,{state:'testing',error:undefined});try{await adapter.verify();const result=await adapter.test(r.deliveryId);await adapter.verify();if(result==='passed')change(i,{state:'tested'});else{change(i,{state:run.onError==='skip'?'test-ignored':'test-error',error:'Suite '+result+'; build no aprobada.'});if(run.onError==='ask')break;}}catch(e){change(i,{state:'blocked',error:String(e)});break;}}
  r=run.rows[i];if(run.git&&terminal(r)&&r.state!=='skipped'){change(i,{commitState:'committing',commitError:undefined});try{if(!adapter.commit||!adapter.gitCheck)throw Error('Git no disponible.');await adapter.verify();await adapter.gitCheck(run,false);const hash=await adapter.commit(run,run.rows[i]);if(!/^[a-f0-9]{40,64}$/.test(hash)||hash===expectedHead(run))throw Error('HEAD inesperado.');change(i,{commitState:'committed',commitHash:hash});}catch(e){change(i,{commitState:'blocked',commitError:String(e)});break;}}
 }return run;
}
