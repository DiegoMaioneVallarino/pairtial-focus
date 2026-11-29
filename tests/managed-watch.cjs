const assert=require('node:assert/strict'),fs=require('node:fs'),ts=require('typescript'),Module=require('node:module');
// Test the actual config without installing Vite; this is not a running watcher test.
const compiled=ts.transpileModule(fs.readFileSync('vite.config.ts','utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,esModuleInterop:true}}).outputText;
const m=new Module('vite-config-test',module);m.require=(id)=>id==='vite'?{defineConfig:x=>x}:id==='@vitejs/plugin-react'?()=>({name:'react'}):require(id);m._compile(compiled,'vite-config-test.cjs');const config=m.exports.default;
for(const folder of ['repositories','managed-backups']){assert.ok(config.server.watch.ignored.includes(`**/${folder}`));assert.ok(config.server.watch.ignored.includes(`**/${folder}/**`));assert.ok(config.server.fs.deny.includes(`**/${folder}/**`));}
assert.ok(config.server.fs.deny.includes('**/.git/**'));assert.ok(!config.server.watch.ignored.some(p=>p.includes('src')));console.log('PASS managed directories excluded from Vite watch and file serving configuration');
