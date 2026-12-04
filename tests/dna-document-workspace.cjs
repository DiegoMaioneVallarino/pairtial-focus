const assert=require('node:assert/strict'),fs=require('node:fs'),ts=require('typescript');
require.extensions['.ts']=(mod,file)=>mod._compile(ts.transpileModule(fs.readFileSync(file,'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText,file);
const {readDnaDraft,writeDnaDraft}=require('../src/features/development/dna-drafts.ts');
const {dnaDocuments}=require('../src/features/development/project-dna.ts');
let drafts=new Map();assert.equal(readDnaDraft(drafts,'a','features'),'');
const original=drafts;
for(const d of dnaDocuments)drafts=writeDnaDraft(drafts,'a',d.id,`# ${d.title}\n\nEspecificación 🚀`);
assert.equal(original.size,0);
for(const d of dnaDocuments){assert.equal(readDnaDraft(drafts,'a',d.id),`# ${d.title}\n\nEspecificación 🚀`);assert.equal(readDnaDraft(drafts,'b',d.id),'');}
const before=drafts;drafts=writeDnaDraft(drafts,'b','features','otro proyecto');assert.equal(readDnaDraft(drafts,'b','features'),'otro proyecto');assert.equal(readDnaDraft(before,'b','features'),'');
drafts=writeDnaDraft(drafts,'a','features','');assert.equal(readDnaDraft(drafts,'a','features'),'');assert.ok(readDnaDraft(drafts,'a','architecture'));assert.equal(readDnaDraft(drafts,'b','features'),'otro proyecto');
drafts=writeDnaDraft(drafts,'b','features','');assert.equal(drafts.has('b'),false);
const component=fs.readFileSync('src/features/development/DnaDocumentWorkspace.tsx','utf8');assert.ok(component.includes('value={draft}'));assert.ok(component.includes('setDraft(projectId,document.id,e.target.value)'));assert.ok(component.includes('pf-dna-sheet-text">{draft}'));assert.ok(component.includes('Al cerrar o recargar Glass se pierde'));assert.ok(component.includes('Este borrador no verifica ninguna build'));assert.ok(!component.includes('dangerouslySetInnerHTML'));
const store=fs.readFileSync('src/features/development/dna-drafts.store.ts','utf8');assert.ok(!store.includes('localStorage'));assert.ok(!store.includes('persist('));assert.ok(!store.includes('fetch('));
const cards=fs.readFileSync('src/features/development/ProjectDnaCards.tsx','utf8');assert.ok(cards.includes('key={active.id} projectId={projectId}'));assert.ok(cards.includes('onClose={()=>onSelect(null)}'));
console.log('PASS DNA document workspace: empty drafts, six documents, project isolation, immutable updates, deletion, session-only store and explicit unverified checklist (domain/static).');
