const assert=require('node:assert/strict'),fs=require('node:fs'),ts=require('typescript');
require.extensions['.ts']=(m,f)=>m._compile(ts.transpileModule(fs.readFileSync(f,'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText,f);
const {makeDrawing,parseAnnotations,drawingColors}=require('../src/features/development/visual-annotations.ts');
for(const tool of ['rectangle','ellipse','brush','arrow','lasso','text']){const a=makeDrawing(tool,tool,drawingColors[0],[{x:-1,y:.4},{x:.5,y:.4},{x:1.2,y:.4}]);assert.equal(a.points[0].x,0);assert.equal(a.points[2].x,1);assert.deepEqual(parseAnnotations(JSON.stringify([a])),[a]);}
assert.throws(()=>makeDrawing('x','brush','red',[{x:0,y:0},{x:1,y:1}]));assert.throws(()=>makeDrawing('x','brush',drawingColors[0],Array(513).fill({x:0,y:0})));assert.throws(()=>makeDrawing('x','arrow',drawingColors[0],[{x:NaN,y:0},{x:1,y:1}]));
for(const f of ['AnnotationMark.tsx','VisualFeedback.tsx']){const path='src/features/development/'+f;assert.deepEqual(ts.transpileModule(fs.readFileSync(path,'utf8'),{fileName:path,reportDiagnostics:true,compilerOptions:{jsx:ts.JsxEmit.ReactJSX,target:ts.ScriptTarget.ES2022,module:ts.ModuleKind.ESNext}}).diagnostics,[]);}
console.log('PASS Selection & Drawing: six tools, bounded geometry, legacy-compatible persistence, invalid input rejection and TSX syntax');
