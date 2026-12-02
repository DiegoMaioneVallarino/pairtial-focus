import assert from 'node:assert/strict';
import {mkdtemp,mkdir,writeFile,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import path from 'node:path';
import net from 'node:net';
import {createCommandRunner,parallelPort} from '../agent/command-runner.mjs';
const temp=await mkdtemp(path.join(tmpdir(),'glass-parallel-'));
const port=async()=>{const s=net.createServer();await new Promise(r=>s.listen(0,'127.0.0.1',r));const p=s.address().port;await new Promise(r=>s.close(r));return p;};
const p1=await port();let p2=await port();while(p2===p1)p2=await port();
const roots=['a','b','c'].map(id=>({id,root:path.join(temp,id)}));
const commands=new Map();let runner;
const reject=(status,msg)=>{throw Object.assign(Error(msg),{status});};
const wait=async(root,id,state)=>{for(let i=0;i<150;i++){const job=runner.inspect(root,id,reject);if(state(job))return job;await new Promise(r=>setTimeout(r,30));}throw Error('timeout waiting for job');};
try{
 for(const root of roots){const dir=path.join(root.root,'node_modules/vite/bin');await mkdir(dir,{recursive:true});await writeFile(path.join(dir,'vite.js'),`const net=require('node:net');const p=Number(process.argv[process.argv.indexOf('--port')+1]);const s=net.createServer();s.listen(p,'127.0.0.1',()=>console.log('http://127.0.0.1:'+p+'/'));`);const cmd={id:'user-test',rootId:root.id,revision:root.id,executable:process.execPath,label:'test fixture',args:['node_modules/vite/bin/vite.js','--host','127.0.0.1','--port',String(root.id==='b'?p2:p1),'--strictPort'],timeoutMs:15000};commands.set(root.id+':user-test',cmd);}
 runner=createCommandRunner(commands);const start=(root,parallel=true)=>runner.start(root,{commandId:'user-test',revision:root.id,confirm:true,parallel},async()=>{},reject);
 assert.equal(parallelPort(commands.get('a:user-test')),p1);assert.equal(parallelPort({...commands.get('a:user-test'),args:['other.js']}),null);
 const a=await start(roots[0]);await wait(roots[0],a.id,j=>j.output.includes('http://'));
 await assert.rejects(start(roots[0]),{status:409});await assert.rejects(start(roots[2]),{status:409});await assert.rejects(start(roots[1],false),{status:409});
 const b=await start(roots[1]);await wait(roots[1],b.id,j=>j.output.includes('http://'));assert.equal(a.parallelPort,p1);assert.equal(b.parallelPort,p2);assert(runner.busy());
 assert.throws(()=>runner.inspect(roots[1],a.id,reject),{status:404});runner.cancel(roots[0],a.id,reject);await wait(roots[0],a.id,j=>j.state!=='running');assert.equal(runner.inspect(roots[1],b.id,reject).state,'running');assert(runner.busy());runner.cancel(roots[1],b.id,reject);await wait(roots[1],b.id,j=>j.state!=='running');assert(!runner.busy());
 const occupied=net.createServer();await new Promise(r=>occupied.listen(p1,'127.0.0.1',r));try{await assert.rejects(start(roots[0]),{status:409});assert(!runner.busy());}finally{await new Promise(r=>occupied.close(r));}
 const exclusive=await start(roots[0],false);await assert.rejects(start(roots[1]),{status:409});runner.cancel(roots[0],exclusive.id,reject);await wait(roots[0],exclusive.id,j=>j.state!=='running');
 console.log('PASS Parallel Experiments: two real child processes, unique ports and roots, occupied port rejection, independent cancellation, exclusive command compatibility');
}finally{runner?.shutdown();await rm(temp,{recursive:true,force:true});}
