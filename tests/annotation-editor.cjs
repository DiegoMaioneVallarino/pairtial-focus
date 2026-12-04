const assert=require('node:assert/strict'),fs=require('node:fs'),ts=require('typescript');
require.extensions['.ts']=(m,f)=>m._compile(ts.transpileModule(fs.readFileSync(f,'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText,f);
const {annotationPalette,eraseAnnotation}=require('../src/features/development/annotation-editor.ts');
const {makeDrawing,parseAnnotations}=require('../src/features/development/visual-annotations.ts');
assert.equal(annotationPalette.length,3);
const rows=annotationPalette.map((c,i)=>makeDrawing(String(i),'brush',c,[{x:.2,y:.2},{x:.8,y:.8}]));
assert.deepEqual(parseAnnotations(JSON.stringify(rows)),rows);
assert.deepEqual(eraseAnnotation(rows,'1'),[rows[0],rows[2]]);assert.equal(rows.length,3);assert.equal(eraseAnnotation(rows,'unknown'),rows);assert.equal(eraseAnnotation(rows,null),rows);
const source=fs.readFileSync('src/features/development/VisualFeedback.tsx','utf8');assert(source.includes('humanReview(delivery)'));assert(source.includes('prepareEvidence(latest(),projectId,deliveryId'));assert(source.includes('setGalleryCover(w,projectId,deliveryId,record)'));assert(source.includes('data-annotation-id'));assert(source.includes('update(next)'));assert(source.includes('sidebar={sidebar}'));assert(source.includes("id:'eraser'"));
for(const f of ['VisualFeedback.tsx','CreativeWorkspace.tsx','annotation-editor.ts','visual-annotations.ts']){const p='src/features/development/'+f;assert.deepEqual(ts.transpileModule(fs.readFileSync(p,'utf8'),{fileName:p,reportDiagnostics:true,compilerOptions:{jsx:ts.JsxEmit.ReactJSX,target:ts.ScriptTarget.ES2022}}).diagnostics,[]);}
console.log('PASS annotation editor: three compatible colors, non-destructive eraser, scoped evidence, manual checklist and TSX syntax');
