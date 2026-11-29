// Machine-readable reporter for Node 22+. Test code must be trusted.
export default async function* reporter(source){
 for await(const {type,data:d} of source){
  if(type==='test:summary'&&!d.file){yield JSON.stringify({event:'summary',counts:d.counts,success:d.success})+'\n';continue;}
  if(!['test:enqueue','test:start','test:pass','test:fail'].includes(type))continue;
  if(typeof d.name!=='string')continue;
  yield JSON.stringify({event:type.slice(5),name:d.name.slice(0,240),file:String(d.file??'').slice(0,1024),line:d.line??0,column:d.column??0,nesting:d.nesting??0,kind:d.details?.type??d.type,skip:!!d.skip,todo:!!d.todo,failure:d.details?.error?.failureType??null,detail:type==='test:fail'?String(d.details?.error?.cause?.message??d.details?.error?.message??'').slice(0,500):undefined,durationMs:d.details?.duration_ms??null})+'\n';
 }
}
