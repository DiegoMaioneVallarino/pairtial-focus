const assert=require('node:assert/strict'),fs=require('node:fs'),ts=require('typescript');
require.extensions['.ts']=(m,f)=>m._compile(ts.transpileModule(fs.readFileSync(f,'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText,f);
const {pipelineFiles,pipelineSteps}=require('../src/features/development/verification-pipeline.ts');
assert.equal(pipelineFiles(undefined),null);assert.deepEqual(pipelineFiles(['added','modified','unchanged','missing'].map(kind=>({kind}))),{total:4,changed:2,identical:1,preserved:1});
for(const phase of ['reading','mapping','compared','applying','recorded','received','discarded','interrupted'])assert(pipelineSteps(phase).slice(2).every(s=>s.state==='unavailable'));
assert.equal(pipelineSteps('reading')[1].state,'pending');assert.equal(pipelineSteps('compared')[1].state,'done');assert.equal(pipelineSteps('interrupted')[0].state,'unknown');
for(const f of ['VerificationPipeline.tsx','DeliveryImporter.tsx','DevelopmentPanel.tsx','verification-pipeline.ts']){const p='src/features/development/'+f;assert.deepEqual(ts.transpileModule(fs.readFileSync(p,'utf8'),{fileName:p,reportDiagnostics:true,compilerOptions:{jsx:ts.JsxEmit.ReactJSX,target:ts.ScriptTarget.ES2022}}).diagnostics,[]);}
console.log('PASS verification pipeline: local counts, unavailable semantic stages, interrupted state, TSX syntax');
