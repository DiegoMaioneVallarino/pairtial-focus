/* Domain smoke tests using TypeScript transpilation and a minimal in-memory Zustand adapter.
   Does not test real Zustand hydration or React rendering. Run: node tests/pearl-smoke.cjs */
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const Module=require('node:module');
const ts=require('typescript');
const oldLoad=Module._load;
const oldTs=require.extensions['.ts'];
function create(){return (init)=>{let state;const api=(selector=x=>x)=>selector(state);api.getState=()=>state;api.setState=(next)=>{state={...state,...(typeof next==='function'?next(state):next)}};state=init(api.setState,api.getState,api);return api;};}
Module._load=function(name,...args){if(name==='zustand')return {create};if(name==='zustand/middleware')return {persist:x=>x,createJSONStorage:x=>x};return oldLoad.call(this,name,...args);};
require.extensions['.ts']=(mod,file)=>mod._compile(ts.transpileModule(fs.readFileSync(file,'utf8'),{fileName:file,compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText,file);
const source=(name)=>require(path.join(__dirname,'../src/features',name));
let passed=0;function test(name,fn){fn();passed++;console.log('PASS',name)}
try{
 const {parseGitLog,inCurrentWeek}=source('pearl/pearl-data.ts');
 const {useActivityStore,getElapsedSeconds}=source('activity/activity.store.ts');
 const {useTasksStore}=source('tasks/tasks.store.ts');
 const {useCalendarStore}=source('calendar/calendar.store.ts');
 const {usePlannerStore}=source('planner/planner.store.ts');
 const hash='a'.repeat(40),hash2='b'.repeat(40);
 test('git import deduplicates, sorts and preserves pipe in subject',()=>{const result=parseGitLog(`${hash}|2026-11-24T12:00:00-06:00|one|two\n${hash2}|2026-11-25T12:00:00-06:00|next\n${hash}|2026-11-24T12:00:00-06:00|one|two`);assert.equal(result.length,2);assert.equal(result[0].hash,hash2);assert.equal(result[1].subject,'one|two');});
 test('invalid git import rejected',()=>assert.throws(()=>parseGitLog('not a record')));
 test('week membership uses local Monday to Sunday',()=>{assert(inCurrentWeek('2026-11-23T12:00:00',new Date(2026,10,27,12)));assert(!inCurrentWeek('2026-11-22T12:00:00',new Date(2026,10,27,12)));});
 test('focus starts with project and target and does not overwrite active timer',()=>{useActivityStore.getState().startTimer('Renderer',null,'project','p1',25);useActivityStore.getState().startTimer('Duplicate',null,'project','p2',50);assert.equal(useActivityStore.getState().activeTimer.title,'Renderer');assert.equal(useActivityStore.getState().activeTimer.targetMinutes,25);});
 test('pause retains elapsed and finish keeps project link',()=>{useActivityStore.setState(s=>({activeTimer:{...s.activeTimer,resumedAt:new Date(Date.now()-63000).toISOString()}}));useActivityStore.getState().pauseTimer();assert(getElapsedSeconds(useActivityStore.getState().activeTimer)>=63);const s=useActivityStore.getState().finishTimer();assert.equal(s.projectId,'p1');assert(s.durationSeconds>=63);assert.equal(useActivityStore.getState().activeTimer,null);});
 test('legacy timer still accepts 3 args',()=>{useActivityStore.getState().startTimer('Legacy',null,'learning');assert.equal(useActivityStore.getState().activeTimer.title,'Legacy');useActivityStore.getState().discardTimer();});
 test('task rescheduling preserves other fields',()=>{useTasksStore.getState().addTask({title:'T',description:'d',priority:'medium',dueDate:null,goalId:null});const task=useTasksStore.getState().tasks[0];useTasksStore.getState().setDueDate(task.id,'2026-11-27');assert.equal(useTasksStore.getState().tasks[0].dueDate,'2026-11-27');assert.equal(useTasksStore.getState().tasks[0].description,'d');});
 test('calendar move synchronizes planner',()=>{const r=useCalendarStore.getState().addEvent({title:'A',description:'',date:'2026-11-23',startTime:'09:00',durationMinutes:60,category:'project',goalId:null});assert(r.success);assert(useCalendarStore.getState().moveEvent(r.eventId,'2026-11-24').success);assert.equal(usePlannerStore.getState().blocks.find(b=>b.sourceId===r.eventId).date,'2026-11-24');});
 test('calendar move rejects conflict and keeps prior date',()=>{const r=useCalendarStore.getState().addEvent({title:'B',description:'',date:'2026-11-25',startTime:'09:00',durationMinutes:60,category:'project',goalId:null});assert(r.success);const m=useCalendarStore.getState().moveEvent(r.eventId,'2026-11-24');assert(!m.success);assert.equal(useCalendarStore.getState().events.find(e=>e.id===r.eventId).date,'2026-11-25');});
 const demo=source('pearl/pearl-demo.ts');
 const {useProjectsStore}=source('projects/projects.store.ts');
 const {useDevelopmentStore}=source('development/development.store.ts');
 test('demo fixtures are dated, labeled and idempotent; existing data preserved',()=>{const before=useTasksStore.getState().tasks.length;assert(demo.loadPearlDemo(new Date(2026,10,27,16)));assert(!demo.loadPearlDemo(new Date(2026,10,27,16)));assert.equal(useTasksStore.getState().tasks.length,before+5);assert.equal(useProjectsStore.getState().projects.filter(x=>demo.isDemoId(x.id)).length,3);const sample=useActivityStore.getState().sessions.filter(x=>demo.isDemoId(x.id));assert(sample.length>=5);assert(sample.every(x=>x.durationSeconds>0&&Date.parse(x.endedAt)>Date.parse(x.startedAt)));assert(useActivityStore.getState().activeTimer.demo);assert.equal(useActivityStore.getState().activeTimer.accumulatedSeconds,420);assert.equal(Object.keys(useDevelopmentStore.getState().projects).filter(demo.isDemoId).length,3);});
 test('finishing demo timer marks generated session, and removing demo preserves real records',()=>{const timer=useActivityStore.getState().activeTimer;useActivityStore.setState({activeTimer:{...timer,resumedAt:null}});const session=useActivityStore.getState().finishTimer();assert(demo.isDemoId(session.id));useActivityStore.getState().startTimer('Real',null,'project','real-project');demo.removePearlDemo();assert(!demo.hasPearlDemo());assert.equal(useActivityStore.getState().activeTimer.title,'Real');assert(useTasksStore.getState().tasks.some(x=>x.title==='T'));assert(!useActivityStore.getState().sessions.some(x=>demo.isDemoId(x.id)));});
 test('demo never replaces real running timer',()=>{assert(demo.loadPearlDemo());assert.equal(useActivityStore.getState().activeTimer.title,'Real');demo.removePearlDemo();});
 const {journeyPoints,journeyPath}=source('pearl/journey-path.ts');
 test('journey handles empty and single stage',()=>{assert.deepEqual(journeyPoints(0),[]);assert.equal(journeyPath([]),'');assert.equal(journeyPath(journeyPoints(1)),'M50 56');});
 test('journey curves pass through every stage and preserve endpoint on partial route',()=>{for(let count=2;count<=7;count++){const pts=journeyPoints(count),path=journeyPath(pts);assert.equal((path.match(/ C/g)||[]).length,count-1);assert(pts.every(p=>p.x>=10&&p.x<=90&&p.y>=10&&p.y<=90));assert(path.endsWith(`${pts[count-1].x} ${pts[count-1].y}`));const part=journeyPath(pts.slice(0,2));assert(path.startsWith(part));}});
 const {createDevelopmentJourney,DEVELOPMENT_GOAL_ID,DEMO_DEVELOPMENT_GOAL_ID}=source('pearl/development-journey.ts');
 const {useGoalsStore}=source('goals/goals.store.ts');
 test('development roadmap has 13 stages, real progress starts unverified',()=>{const real=createDevelopmentJourney();assert.equal(real.id,DEVELOPMENT_GOAL_ID);assert.equal(real.stages.length,13);assert.equal(real.stages.filter(x=>x.status==='completed').length,0);assert.equal(real.stages.filter(x=>x.status==='available').length,1);assert.equal(new Set(real.stages.map(x=>x.id)).size,13);});
 test('demo roadmap is explicitly marked and removal retains real goals',()=>{const real=createDevelopmentJourney(),fixture=createDevelopmentJourney(true);assert.equal(fixture.stages.filter(x=>x.status==='completed').length,4);assert.equal(fixture.id,DEMO_DEVELOPMENT_GOAL_ID);useGoalsStore.setState(s=>({goals:[...s.goals,real,fixture],activeGoalId:fixture.id}));demo.removePearlDemo();assert(useGoalsStore.getState().goals.some(x=>x.id==='math-goal'));assert(!useGoalsStore.getState().goals.some(x=>x.id===fixture.id));assert.equal(useGoalsStore.getState().activeGoalId,real.id);});
 test('color update keeps other project data unchanged',()=>{const id=useProjectsStore.getState().addProject({name:'Color test',description:'Description',color:'#873cff',goalId:null,dueDate:null});const before=useProjectsStore.getState().projects.find(x=>x.id===id);useProjectsStore.getState().updateProject(id,{color:'#ff5a12'});const after=useProjectsStore.getState().projects.find(x=>x.id===id);assert.deepEqual(after,{...before,color:'#ff5a12'});});
 console.log(`${passed} smoke tests passed`);
}finally{Module._load=oldLoad;if(oldTs)require.extensions['.ts']=oldTs;else delete require.extensions['.ts'];}
