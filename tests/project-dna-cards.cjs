const assert=require('node:assert/strict'),fs=require('node:fs'),ts=require('typescript');
require.extensions['.ts']=(mod,file)=>mod._compile(ts.transpileModule(fs.readFileSync(file,'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText,file);
const {dnaDocuments,readDnaDocument}=require('../src/features/development/project-dna.ts');
assert.deepEqual(dnaDocuments.map(d=>d.id),['features','architecture','visual','files','roadmap','checklist']);
assert.equal(new Set(dnaDocuments.map(d=>d.file)).size,6);
for(const d of dnaDocuments){assert.equal(readDnaDocument(d.id),d);assert.ok(d.topics.length===3);}
assert.equal(readDnaDocument(null),undefined);assert.equal(readDnaDocument('invalid'),undefined);
const page=fs.readFileSync('src/pages/ProjectDetailPage.tsx','utf8'), cards=fs.readFileSync('src/features/development/ProjectDnaCards.tsx','utf8'), overview=fs.readFileSync('src/features/development/ProjectRoadmapOverview.tsx','utf8');
assert.match(page,/tab==='specs'&&<ProjectDnaCards/);assert.match(page,/if\(importBusyRef.current\)return;setImportOpen\(false\);setSearchParams/);assert.ok(page.includes("p.set('dna',id)"));assert.ok(page.includes("p.delete('dna')"));assert.ok(cards.includes('aria-pressed={active?.id===d.id}'));assert.ok(cards.includes('onSelect(null)'));assert.ok(cards.includes('Documentos actuales'));assert.ok(cards.includes('sin análisis de IA'));assert.ok(overview.includes("onOpenSpec('checklist')"));assert.ok(overview.includes('onOpenSpec(id)'));
console.log('PASS Project DNA: six unique documents, safe selection, deep links, legacy access, explicit visual-only scope (domain/static).');
