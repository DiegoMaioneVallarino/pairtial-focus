import {StringDecoder} from 'node:string_decoder';
import path from 'node:path';
const MAX=2000,MAX_LINE=8192;
export function createTestReport(root){
 const decoder=new StringDecoder('utf8');let partial='',discard=false,invalid=false,summary=null,seq=0,events=0;const rows=[],groups=new Map(),suites=new Set();
 const key=e=>JSON.stringify([e.file,e.line,e.column,e.nesting,e.name]);
 function accept(line){
  let e;try{e=JSON.parse(line);}catch{invalid=true;return;}if(!e||typeof e!=='object'){invalid=true;return;}if(++events>MAX*10){invalid=true;return;}
  if(e.event==='summary'){
   const c=e.counts;if(summary||typeof e.success!=='boolean'||!c||!['tests','passed','failed','cancelled','skipped','todo'].every(k=>Number.isSafeInteger(c[k])&&c[k]>=0)||c.tests!==c.passed+c.failed+c.cancelled+c.skipped+c.todo){invalid=true;return;}
   summary={total:c.tests,passed:c.passed,failed:c.failed,cancelled:c.cancelled,skipped:c.skipped,todo:c.todo,success:e.success};return;
  }
  if(summary||!['enqueue','start','pass','fail'].includes(e.event)||typeof e.name!=='string'||typeof e.file!=='string'||e.name.length>240||e.file.length>1024){invalid=true;return;}
  const k=key(e),wrapper=e.name===e.file||e.nesting===0&&e.line===1&&e.column===1&&path.resolve(root,e.name)===path.resolve(root,e.file);
  if(e.kind==='suite'){suites.add(k);return;}
  if(suites.has(k))return;
  const group=groups.get(k)??[];groups.set(k,group);
  function add(){if(rows.length>=MAX){invalid=true;return;}const rel=path.relative(root,e.file);const r={id:++seq,name:e.name,file:rel&&!rel.startsWith('..')&&!path.isAbsolute(rel)?rel.split(path.sep).join('/'):'',line:Number.isSafeInteger(e.line)?e.line:0,state:'waiting',durationMs:null};rows.push(r);group.push(r);return r;}
  if(e.event==='enqueue'){if(!wrapper)add();return;}
  if(e.event==='start'){if(wrapper)return;const r=group.find(x=>x.state==='waiting')??add();if(r)r.state='running';return;}
  const r=group.find(x=>x.state==='running')??group.find(x=>x.state==='waiting')??add();if(!r)return;
  r.state=e.todo?'todo':e.skip?'skipped':e.event==='pass'?'passed':e.failure==='cancelledByParent'?'cancelled':'failed';if(typeof e.detail==='string')r.detail=e.detail.slice(0,500);r.durationMs=typeof e.durationMs==='number'&&Number.isFinite(e.durationMs)&&e.durationMs>=0?e.durationMs:null;
 }
 function feed(text){for(const chunk of text.split(/(?<=\n)/)){if(discard){if(chunk.endsWith('\n'))discard=false;continue;}partial+=chunk;if(partial.length>MAX_LINE){invalid=true;partial='';discard=!chunk.endsWith('\n');continue;}if(partial.endsWith('\n')){const line=partial.trim();partial='';if(line)accept(line);}}}
 return {write:b=>feed(decoder.write(b)),end:()=>{feed(decoder.end());if(partial.trim())invalid=true;},snapshot:()=>{const counts=Object.fromEntries(['passed','failed','cancelled','skipped','todo'].map(s=>[s,rows.filter(r=>r.state===s).length]));return {cases:rows.map(r=>({...r})),summary,complete:!!summary&&!invalid&&summary.total===rows.length&&Object.keys(counts).every(k=>counts[k]===summary[k]),invalid};}};
}
