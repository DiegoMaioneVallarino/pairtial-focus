const assert=require('node:assert/strict'),fs=require('node:fs'),ts=require('typescript');
const old=require.extensions['.ts'];require.extensions['.ts']=(mod,file)=>mod._compile(ts.transpileModule(fs.readFileSync(file,'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText,file);
try{
 const {operationsStatistics}=require('../src/features/dashboard/operations-statistics.ts');
 const {recordObservedHead}=require('../src/features/pearl/pearl-data.ts');
 const now=new Date(2026,11,1,12),stamp=(d,h=9)=>new Date(2026,11,d,h).toISOString();
 const projects=[{id:'a',name:'A'},{id:'b',name:'B'},{id:'c',name:'C'}];
 const c=(hash,date)=>({hash,date,subject:'test'}),a='a'.repeat(40),b='b'.repeat(40);
 const delivery=(id,createdAt)=>({id,createdAt,version:'v1',changes:[]});
 const work={a:{commits:[c(a,stamp(1)),c(a.toUpperCase(),stamp(1)),c('bad',stamp(1)),c(b,stamp(2))],deliveries:[delivery('d',stamp(1)),delivery('d',stamp(1))]},b:{commits:[c(a,stamp(1))],deliveries:[delivery('d',stamp(1))]},c:{deliveries:[]},deleted:{commits:[c(b,stamp(1))],deliveries:[]}};
 const s=(id,projectId,category,durationSeconds,endedAt=stamp(1))=>({id,projectId,category,durationSeconds,endedAt,title:id});
 const sessions=[s('1','a','project',60),s('1','a','project',60),s('2','b','learning',60),s('3',null,'other',60),s('4','a','project',-20),s('5','a','project',100,stamp(2)),s('6','a','project',100,'invalid'),s('7','a','project',100,stamp(1,13))];
 let r=operationsStatistics(sessions,projects,work,undefined,now);assert.equal(r.weekCommits,1);assert.equal(r.mosaicTotal,1);assert.equal(r.weekDeliveries,2);assert.equal(r.totalSeconds,180);assert.equal(r.developmentSeconds,60);assert.equal(r.gitKnown,2);assert.equal(r.projectCount,3);assert.equal(r.commits[0].projects.length,2);assert.deepEqual(r.percentages,[34,33,0,0,33]);assert.equal(r.mosaicDates.length,84);assert.equal(r.weekDates[0],'2026-11-30');assert.equal(r.mosaicDates.at(-1),'2026-12-06');assert.equal(r.days.get('2026-12-01').sessions.length,3);assert.equal(r.days.get('2026-12-01').deliveries.length,2);
 r=operationsStatistics(sessions,projects,work,'a',now);assert.equal(r.weekDeliveries,1);assert.equal(r.weekCommits,1);assert.equal(r.totalSeconds,60);assert.equal(r.percentages[0],100);assert.equal(r.gitKnown,1);assert.equal(r.commits[0].projects.length,1);
 r=operationsStatistics(sessions,projects,work,'c',now);assert.equal(r.gitKnown,0);assert.equal(r.totalSeconds,0);assert.equal(r.weekCommits,0);assert.deepEqual(r.percentages,[0,0,0,0,0]);
 r=operationsStatistics(sessions,projects,{...work,c:{commits:[],deliveries:[]}},'c',now);assert.equal(r.gitKnown,1);assert.equal(r.mosaicTotal,0);
 r=operationsStatistics(sessions,projects,work,undefined,new Date(2026,11,7,12));assert.equal(r.weekCommits,0);assert.equal(r.totalSeconds,0);assert.equal(r.mosaicTotal,2);
 const imported=[c(a,stamp(1))];assert.equal(recordObservedHead(undefined,{head:b,commits:[]}),undefined);assert.equal(recordObservedHead(imported,{head:b,commits:[c(a,stamp(1))]}),imported);assert.equal(recordObservedHead(imported,{head:a,commits:[c(a.toUpperCase(),stamp(1))]}).length,1);assert.equal(recordObservedHead(imported,{head:b,commits:[c(a,stamp(1)),c(b,stamp(1))]}).length,2);
 assert.equal(work.a.commits.length,4);assert.equal(sessions.length,8);
 const read=p=>fs.readFileSync(p,'utf8');for(const p of ['src/features/dashboard/components/DailyOverview.tsx','src/features/dashboard/components/DevelopmentCharts.tsx','src/features/pearl/CommitMosaic.tsx','src/features/pearl/DevelopmentActivity.tsx'])assert(read(p).includes('useOperationsStatistics(projectId)'));
 const mosaic=read('src/features/pearl/CommitMosaic.tsx');assert(mosaic.includes('showModal()'));assert(mosaic.includes('disabled={future}'));assert(mosaic.includes('onClick={()=>setSelected(date)}'));
 console.log('PASS Operations statistics: scope, week rollover, deduplication, invalid/future records, missing vs empty history, exact percentages, day detail and wiring');
}finally{if(old)require.extensions['.ts']=old;else delete require.extensions['.ts'];}
