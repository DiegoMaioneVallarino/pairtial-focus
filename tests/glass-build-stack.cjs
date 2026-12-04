const assert=require('node:assert/strict'),fs=require('node:fs'),ts=require('typescript');
const p='src/features/development/BuildGallery.tsx',s=fs.readFileSync(p,'utf8'),css=fs.readFileSync('src/features/development/build-gallery.css','utf8');
assert(s.includes("dedicated?'pf-gallery-stack':''"));
assert(s.includes('key={d.id}')&&s.includes('aria-pressed={selected.id===d.id}')&&s.includes('onClick={()=>selectBuild(d.id)}'));
assert(s.includes('cover.title')&&s.includes('Sin captura')&&s.includes('<BuildTimeline'));
for(const x of ['backdrop-filter:blur(15px)','margin-inline-start:calc(-1 * var(--stack-overlap))','overflow-x:auto','isolation:isolate','[aria-pressed=true]{z-index:3',':focus-visible{z-index:4','prefers-reduced-motion:reduce'])assert(css.includes(x),x);
assert.deepEqual(ts.transpileModule(s,{fileName:p,reportDiagnostics:true,compilerOptions:{jsx:ts.JsxEmit.ReactJSX,target:ts.ScriptTarget.ES2022,module:ts.ModuleKind.ESNext}}).diagnostics,[]);
console.log('PASS glass stack static wiring, CSS overlap, selection, reduced motion and syntax; browser rendering not tested');
