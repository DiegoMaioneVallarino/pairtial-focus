import assert from 'node:assert/strict';
import {mkdtemp,mkdir,writeFile,readFile,rename,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {execFileSync} from 'node:child_process';
import {createHash} from 'node:crypto';
import path from 'node:path';
import {startEngine} from '../desktop/engine.mjs';
const dir=await mkdtemp(path.join(tmpdir(),'glass-lifecycle-'));let engine;
const hash=s=>createHash('sha256').update(s).digest('hex');
try{
 const base=path.join(dir,'glass'),root=path.join(dir,'external'),bin=path.join(dir,'trash');
 for(const p of [base,root,bin])await mkdir(p);
 await mkdir(path.join(root,'node_modules'));await writeFile(path.join(root,'node_modules','keep'),'dependency');
 await writeFile(path.join(root,'package.json'),'{}');await writeFile(path.join(root,'app.txt'),'original');
 const git=(...a)=>execFileSync('git',a,{cwd:root,encoding:'utf8'}).trim();
 git('init','-q','-b','main');git('config','user.name','Lifecycle');git('config','user.email','test@example.invalid');await writeFile(path.join(root,'.gitignore'),'node_modules/\n');git('add','.');git('commit','-qm','baseline');git('remote','add','origin','https://github.com/example/fixture.git');const head=git('rev-parse','HEAD');
 engine=await startEngine(base);const {id}=await engine.adoptLocalProject(root);
 const req=async(method,route,body)=>{const r=await engine.request({method,route,...(body===undefined?{}:{body:JSON.stringify(body)})});return {status:r.status,data:JSON.parse(Buffer.from(r.bytes).toString())};};
 const state=()=>req('GET','/v1/git?root='+id);
 assert.equal((await state()).data.head,head);assert.equal((await state()).data.origin,'https://github.com/example/fixture.git');assert.equal(await readFile(path.join(root,'node_modules','keep'),'utf8'),'dependency');console.log('PASS adoption, existing Git and dependencies');
 await engine.close();engine=await startEngine(base);assert.equal(await engine.projectPath(id),root);assert.equal((await state()).data.head,head);console.log('PASS restart preserves root and Git');
 const apply=await req('POST','/v1/apply',{root:id,deliveryId:'lifecycle-build',files:[{path:'app.txt',before:hash('original'),after:hash('updated'),size:7,data:Buffer.from('updated').toString('base64')}]});assert.equal(apply.status,200,JSON.stringify(apply.data));assert.equal(await readFile(path.join(root,'app.txt'),'utf8'),'updated');assert.equal((await state()).data.head,head);console.log('PASS safe apply into original external folder, no automatic commit');
 const trash=async p=>rename(p,path.join(bin,'external'));
 assert.equal((await engine.deleteProjectSource(id,{confirm:async(_folder,hasGit,dirty)=>{assert.equal(hasGit,true);assert.equal(dirty,true);return false;},trash})).deleted,false);assert.equal(await engine.projectPath(id),root);console.log('PASS dirty deletion cancellation preserves root');
 assert.equal((await engine.deleteProjectSource(id,{confirm:async(_folder,hasGit,dirty)=>{assert.equal(hasGit,true);assert.equal(dirty,true);return true;},trash})).deleted,true);assert.equal(await readFile(path.join(bin,'external','app.txt'),'utf8'),'updated');assert.equal(await readFile(path.join(bin,'external','node_modules','keep'),'utf8'),'dependency');await engine.close();engine=await startEngine(base);await assert.rejects(engine.projectPath(id));console.log('PASS simulated trash preserves contents and catalog removal survives restart');
}finally{if(engine)await engine.close();await rm(dir,{recursive:true,force:true});}
