const assert=require('node:assert/strict'),fs=require('node:fs'),ts=require('typescript');
require.extensions['.ts']=(mod,file)=>mod._compile(ts.transpileModule(fs.readFileSync(file,'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText,file);
const {runningApplication,applicationUrls,fullViewport}=require('../src/features/development/application-viewer.ts');
const job={id:'a',rootId:'root',commandId:'user-test',state:'running',output:'http://localhost:5173/ https://example.org:4444/'};
assert.equal(runningApplication([job],'agent:other'),undefined);assert.equal(runningApplication([{...job,commandId:'tests'},job],'agent:root'),job);assert.equal(runningApplication([{...job,state:'passed'}],'agent:root'),undefined);
assert.deepEqual(applicationUrls(job),['http://localhost:5173/']);assert.deepEqual(applicationUrls({...job,state:'timeout'}),[]);assert.deepEqual(applicationUrls({...job,commandId:'tests'}),[]);
const r={x:10,y:20,width:400,height:300};assert.deepEqual(fullViewport(r,800,600,true),r);for(const [rect,w,h,visible] of [[r,800,600,false],[r,400,600,true],[{...r,y:-1},800,600,true],[{...r,height:0},800,600,true]])assert.deepEqual(fullViewport(rect,w,h,visible),{x:0,y:0,width:0,height:0});
console.log('Application Viewer: root/job isolation, local URLs and fully visible viewport passed');

const native={...job,commandId:'native-dev',nativeConsole:true,mode:'server',serverPort:5173,readiness:'ready'};
assert.equal(runningApplication([native],'agent:root'),native);assert.deepEqual(applicationUrls(native),['http://127.0.0.1:5173/']);assert.deepEqual(applicationUrls({...native,readiness:'starting'}),[]);assert.deepEqual(applicationUrls({...native,commandId:'native-install'}),[]);console.log('PASS Native CMD viewer: readiness and non-development job isolation');
const {runtimeStatus}=require('../src/features/development/application-viewer.ts');assert.equal(runtimeStatus(native,true),'Aplicación conectada');assert.equal(runtimeStatus(native,false),'HTTP disponible · conectando visor');assert.match(runtimeStatus({...native,readiness:'starting',runtimeProbe:{phase:'waiting-http'}}),/Puerto detectado/);assert.match(runtimeStatus({...native,readiness:'starting',runtimeProbe:{phase:'http-error',detail:'HTTP 503'}}),/503/);assert.match(runtimeStatus({...native,stopReason:'timeout'}),/agotado/);console.log('PASS runtime diagnostic states');
const {clippedViewport}=require('../src/features/development/application-viewer.ts');
assert.deepEqual(clippedViewport({x:-20,y:30,width:100,height:200},80,120),{x:0,y:30,width:80,height:90});
assert.equal(clippedViewport({x:900,y:30,width:100,height:200},80,120).width,0);
assert.deepEqual(clippedViewport(r,800,600),r);
console.log('PASS partial viewport clipping');
