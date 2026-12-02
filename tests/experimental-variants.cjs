const assert=require('node:assert/strict'),fs=require('node:fs'),ts=require('typescript');
require.extensions['.ts']=(m,f)=>m._compile(ts.transpileModule(fs.readFileSync(f,'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText,f);
const {experimentVariants}=require('../src/features/development/experiment-domain.ts');
const origin={projectId:'p',slotId:'s',createdAt:'2026-01-01'};
const w=(handleId,experimentOrigin)=>({binding:{handleId},experimentOrigin});
const projects=['p','a','b','other','wrong','shared','shared2','unbound'].map(id=>({id}));
const workspaces={p:w('original',origin),a:w('a',origin),b:w('b',{...origin,createdAt:'2026-01-02'}),other:w('other',{...origin,projectId:'q'}),wrong:w('wrong',{...origin,slotId:'t'}),shared:w('original',origin),shared2:w('a',origin),unbound:w(undefined,origin)};
assert.deepEqual(experimentVariants('p','s',projects,workspaces).map(p=>p.id),['b']);
delete workspaces.shared2;assert.deepEqual(experimentVariants('p','s',projects,workspaces).map(p=>p.id),['a','b']);
assert.deepEqual(experimentVariants('p','t',projects,workspaces).map(p=>p.id),['wrong']);
assert.deepEqual(experimentVariants('q','s',projects,workspaces).map(p=>p.id),['other']);
for(const f of ['ExperimentLab.tsx','experiment-domain.ts','TimeTravel.tsx','CreativeWorkspace.tsx','development.store.ts','../projects/project-creation.ts']){const p='src/features/development/'+f;assert.deepEqual(ts.transpileModule(fs.readFileSync(p,'utf8'),{fileName:p,reportDiagnostics:true,compilerOptions:{jsx:ts.JsxEmit.ReactJSX,target:ts.ScriptTarget.ES2022,module:ts.ModuleKind.ESNext}}).diagnostics,[],p);}
console.log('PASS Experimental Variants: exact origin, stable ordering, foreign slots, duplicate roots, unbound projects and TSX syntax');
