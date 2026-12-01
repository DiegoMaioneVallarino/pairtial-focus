const assert=require('node:assert/strict'),fs=require('node:fs'),ts=require('typescript');
const read=p=>fs.readFileSync(p,'utf8');
const page=read('src/pages/ProjectDetailPage.tsx'),panel=read('src/features/development/DevelopmentPanel.tsx'),importer=read('src/features/development/DeliveryImporter.tsx'),creative=read('src/features/development/CreativeWorkspace.tsx');
assert(creative.includes('onClick={onImport}'));
assert(page.includes('onImport={()=>setImportOpen(true)}')&&page.includes('creativeImport={creativeImport}'));
assert.equal((panel.match(/<DeliveryImporter\b/g)||[]).length,1);
assert(panel.includes("jobs.some(j=>j.state==='running')"));
assert(importer.includes('onConfirm={()=>void apply()}')&&importer.includes('onRegister({version:'));
assert(importer.includes('onDrop={')&&importer.includes('onViewer?.(id)'));
assert(importer.includes('!summary.withinLimit')&&importer.includes('stale||running.current'));
for(const file of ['src/pages/ProjectDetailPage.tsx','src/features/development/DevelopmentPanel.tsx','src/features/development/DeliveryImporter.tsx','src/features/development/CreativeWorkspace.tsx','src/features/development/AutomaticTestExecution.tsx']){const result=ts.transpileModule(read(file),{fileName:file,reportDiagnostics:true,compilerOptions:{jsx:ts.JsxEmit.ReactJSX,target:ts.ScriptTarget.ES2022,module:ts.ModuleKind.ESNext}});assert.deepEqual(result.diagnostics,[],file);}
console.log('PASS Build Playground: static wiring, single importer, guard, sustained confirmation, return, TSX syntax (not UI execution)');
