const assert=require('node:assert/strict'),fs=require('node:fs'),ts=require('typescript');
require.extensions['.ts']=(mod,file)=>mod._compile(ts.transpileModule(fs.readFileSync(file,'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText,file);
const {availableLocalRoots,initialViewerTarget,requestInitialLaunch,consumeInitialLaunch}=require('../src/features/projects/creation-entry.ts');
const roots=[{id:'a',name:'A'},{id:'b',name:'B',managed:true}];assert.deepEqual(availableLocalRoots(roots,['agent:b']),[roots[0]]);
const w={deliveries:[],baseline:[{path:'index.html'}],binding:{handleId:'agent:a'}};assert.equal(initialViewerTarget(w,'agent:a'),true);for(const bad of [{...w,deliveries:[{}]},{...w,baseline:[]},{...w,referenceNeedsReview:true},{...w,lastRestore:{}},{...w,binding:{handleId:'agent:b'}}])assert.throws(()=>initialViewerTarget(bad,'agent:a'));
requestInitialLaunch('p');assert.equal(consumeInitialLaunch('other'),false);assert.equal(consumeInitialLaunch('p'),true);assert.equal(consumeInitialLaunch('p'),false);console.log('PASS creation entry: authorized roots, initial reference and one-shot launch');
