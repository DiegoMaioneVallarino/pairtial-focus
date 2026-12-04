const assert=require('node:assert/strict'),fs=require('node:fs'),ts=require('typescript');
require.extensions['.ts']=(m,f)=>m._compile(ts.transpileModule(fs.readFileSync(f,'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText,f);
const {recordHumanReview,humanReview}=require('../src/features/development/human-build-verifier.ts');
const {attachTestPlan}=require('../src/features/development/test-center.ts');
let w=attachTestPlan({deliveries:[]},{id:'a',appliedAt:'date',verifiedAt:'old',checks:[]});
const d=w.deliveries[0];assert.throws(()=>recordHumanReview(w,d,'build','passed','ok','r'));assert.throws(()=>recordHumanReview(w,d,'functional','passed',' ','r'));
w=recordHumanReview(w,d,'functional','passed','Observed gesture','r','date');assert.equal(humanReview(w.deliveries[0])[0].status,'passed');assert.equal(w.deliveries[0].verifiedAt,null);assert.equal(w.deliveries[0].testPlan.runs[0].source,'manual');assert.throws(()=>recordHumanReview(w,d,'functional','failed','stale','r2'));
w=recordHumanReview(w,w.deliveries[0],'functional','failed','Regression','r2');assert.equal(w.deliveries[0].testPlan.runs.length,2);assert.equal(humanReview(w.deliveries[0])[0].status,'failed');
for(const f of ['ManualReviewControls.tsx','HumanBuildVerifier.tsx','VisualFeedback.tsx','CreativeWorkspace.tsx']){const p='src/features/development/'+f;assert.deepEqual(ts.transpileModule(fs.readFileSync(p,'utf8'),{fileName:p,reportDiagnostics:true,compilerOptions:{jsx:ts.JsxEmit.ReactJSX,target:ts.ScriptTarget.ES2022}}).diagnostics,[]);}
console.log('PASS manual review: scoped manual criteria, evidence required, stale rejection, append-only results, invalidation and TSX syntax');
