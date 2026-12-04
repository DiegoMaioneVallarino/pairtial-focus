const assert=require('node:assert/strict'),fs=require('node:fs'),ts=require('typescript');
require.extensions['.ts']=(m,f)=>m._compile(ts.transpileModule(fs.readFileSync(f,'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText,f);
const {humanReview}=require('../src/features/development/human-build-verifier.ts');
assert.deepEqual(humanReview(),[]);
const d={checks:[],testPlan:{cases:[{id:'c',kind:'command',name:'Build'},{id:'m',kind:'manual',name:'Gestos',instructions:'Arrastrar',expected:'Respuesta fluida'}],runs:[]}};
assert.deepEqual(humanReview(d),[{id:'m',name:'Gestos',instructions:'Arrastrar',expected:'Respuesta fluida',status:'pending',evidence:''}]);
d.testPlan.runs.push({caseId:'m',status:'passed',evidence:'Revisión registrada'},{caseId:'m',status:'failed',evidence:'Regresión'});
assert.equal(humanReview(d)[0].status,'failed');assert.equal(humanReview(d)[0].evidence,'Regresión');
assert.equal(humanReview({checks:[{name:'Histórica',status:'pending',evidence:''}]})[0].status,'pending');
for(const f of ['HumanBuildVerifier.tsx','CreativeWorkspace.tsx','DevelopmentPanel.tsx','human-build-verifier.ts']){const p='src/features/development/'+f;assert.deepEqual(ts.transpileModule(fs.readFileSync(p,'utf8'),{fileName:p,reportDiagnostics:true,compilerOptions:{jsx:ts.JsxEmit.ReactJSX,target:ts.ScriptTarget.ES2022}}).diagnostics,[]);}
assert(fs.readFileSync('src/features/development/CreativeWorkspace.tsx','utf8').includes('<HumanBuildVerifier projectId={projectId} delivery={selected}'));
assert(fs.readFileSync('src/features/development/DevelopmentPanel.tsx','utf8').includes('Abrir verificación humana'));
console.log('PASS human verifier: recorded manual criteria, latest results, legacy compatibility, empty state and static integration');
