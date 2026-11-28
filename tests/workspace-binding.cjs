/* Pure policy and mock directory tests, not browser permission or IndexedDB integration. */
const assert=require('node:assert/strict');const fs=require('node:fs');const path=require('node:path');const ts=require('typescript');
require.extensions['.ts']=(mod,file)=>mod._compile(ts.transpileModule(fs.readFileSync(file,'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText,file);
const {excludedPath,parseExclusions,hasBaseline,validateInventory}=require('../src/features/development/workspace-policy.ts');
const {scanDirectory}=require('../src/features/development/workspace-binding.ts');const {scanFolder,scanZip,compare}=require('../src/features/development/archive.ts');
const {makeContextZip}=require('../src/features/development/context-export.ts');
let n=0;async function test(name,fn){await fn();n++;console.log('PASS',name);}
function file(name,body='x'){return {kind:'file',name,getFile:async()=>new File([body],name)};}
function dir(name,children=[]){return {kind:'directory',name,async *values(){yield* children;}};}
(async()=>{
 await test('protected paths case-insensitive, examples allowed',()=>{for(const p of ['src/.env.local','NODE_MODULES/a','.git/config','key.pem','.npmrc'])assert(excludedPath(p,[]));assert(!excludedPath('.env.example',[]));assert(!excludedPath('src/main.ts',[]));});
 await test('custom relative directory and wildcard exclusions',()=>{const r=parseExclusions('assets/raw\n*.tmp\nnotes?.txt\n*.tmp');assert.equal(r.length,3);assert(excludedPath('assets/raw/a.png',r));assert(!excludedPath('src/assets/raw/a.png',r));assert(excludedPath('src/a.tmp',r));assert(excludedPath('notes1.txt',r));assert(!excludedPath('notes12.txt',r));assert.throws(()=>parseExclusions('../x'));assert.throws(()=>parseExclusions('**/a'));});
 await test('empty authorized root is valid baseline',async()=>{assert.deepEqual(await scanDirectory(dir('empty'),[]),[]);assert(hasBaseline({baseline:[],binding:{}}));assert(!hasBaseline({baseline:[]}));});
 await test('recursive scan skips protected and custom paths before reading',async()=>{const root=dir('project',[dir('src',[file('index.ts','hello')]),dir('node_modules',[{kind:'file',name:'bad',getFile:()=>{throw Error('must not read');}}]),file('.env'),file('temp.tmp')]);const files=await scanDirectory(root,['*.tmp']);assert.equal(files.length,1);assert.equal(files[0].path,'src/index.ts');assert.equal(files[0].sha256,'2cf24dba5fb0a30e26e83b2ac5b9e29e1b161e5c1fa7425e73043362938b9824');});
 await test('read failure rejects entire scan',async()=>assert.rejects(scanDirectory(dir('root',[file('a'),{kind:'file',name:'b',getFile:async()=>{throw Error('denied');}}]),[]),/denied/));
 await test('case collisions rejected',async()=>assert.rejects(scanDirectory(dir('root',[file('A'),file('a')]),[]),/duplicada/));
 await test('inventory limits enforced',()=>{assert.throws(()=>validateInventory([{path:'big',size:51*1024*1024}]));assert.throws(()=>validateInventory(Array.from({length:2501},(_,i)=>({path:String(i),size:0}))));});
 await test('manual scan matches ZIP exclusions and hashes',async()=>{const mk=(p,b)=>Object.assign(new File([b],p.split('/').pop()),{webkitRelativePath:'root/'+p});const local=await scanFolder([mk('src/a.ts','same'),mk('src/a.tmp','skip'),mk('.env','secret')],['*.tmp']);const zip=new File([makeContextZip([{path:'src/a.ts',content:'same'},{path:'src/a.tmp',content:'skip'},{path:'.env',content:'secret'}])],'test.zip');const imported=await scanZip(zip,'',['*.tmp']);assert.deepEqual(local,imported);assert.equal(compare(local,imported,true)[0].kind,'unchanged');});
 console.log(`${n} workspace tests passed`);
})().catch(e=>{console.error(e);process.exitCode=1;});
