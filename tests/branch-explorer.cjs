const assert=require('node:assert/strict'),fs=require('node:fs'),ts=require('typescript');
require.extensions['.ts']=(mod,file)=>mod._compile(ts.transpileModule(fs.readFileSync(file,'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText,file);
const {branchLayout}=require('../src/features/development/branch-explorer.ts');
const d=(id,parentDeliveryId,extra={})=>({id,version:id,parentDeliveryId,...extra});
assert.equal(branchLayout([]).nodes.length,0);
const g=branchLayout([d('c','a'),d('a',null),d('b','a'),d('d','c')]);assert.equal(g.edges.length,3);assert.notEqual(g.positions.get('b').lane,g.positions.get('c').lane);assert.equal(g.positions.get('d').lane,g.positions.get('c').lane);assert(g.positions.get('d').x>g.positions.get('c').x);
assert.equal(branchLayout([d('a','b'),d('b','a')]).edges.length,0);assert.equal(branchLayout([d('a','a')]).edges.length,0);assert.equal(branchLayout([d('a','missing')]).edges.length,0);assert.equal(branchLayout([d('a',null),d('b','a',{parentRestoreId:'restore'})]).edges.length,0);assert.equal(branchLayout([d('a'),d('b')]).edges.length,0);
for(const f of ['src/features/development/BranchExplorer.tsx','src/pages/ProjectDetailPage.tsx'])assert.deepEqual(ts.transpileModule(fs.readFileSync(f,'utf8'),{fileName:f,reportDiagnostics:true,compilerOptions:{jsx:ts.JsxEmit.ReactJSX,target:ts.ScriptTarget.ES2022}}).diagnostics,[]);
console.log('PASS branch layout: empty, out-of-order ancestry, forks, cycles, missing parents, restoration, legacy, TSX syntax');
