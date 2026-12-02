import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {mkdtemp,mkdir,writeFile,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import path from 'node:path';
import {authorizeRoots,protectedPath} from '../agent/local-agent.mjs';
import {authorizeBackupDir} from '../agent/safe-apply.mjs';
import {run,authorizeGit} from '../agent/git-integration.mjs';
import {gitRemote,githubURL} from '../agent/git-remote.mjs';
const executable=await authorizeGit(process.env.PF_TEST_GIT??'/usr/bin/git');
const dir=await mkdtemp(path.join(tmpdir(),'pf-remote-')),project=path.join(dir,'project'),back=path.join(dir,'back');let n=0;
const test=async(name,fn)=>{await fn();console.log('PASS',name);n++;};
const git=(...args)=>execFileSync(executable,args,{cwd:project,encoding:'utf8'}).trim();
try{
 await mkdir(project);await mkdir(back);git('init','-q','-b','main');git('config','user.name','Test');git('config','user.email','test@example.invalid');await writeFile(path.join(project,'a.txt'),'one');git('add','a.txt');git('commit','-qm','first');const first=git('rev-parse','HEAD');git('remote','add','origin','https://github.com/example/demo.git');
 const roots=await authorizeRoots([project]),root=[...roots.values()][0],backup=await authorizeBackupDir(back,roots);const reject=(status,message)=>{throw Object.assign(Error(message),{status});};const ctx={root,backup,executable,reject,protectedPath,parts:p=>p.split('/'),resolveEntry:async()=>project};
 let remote=first,calls=[];const network=async(exe,r,args,rej,missing,timeout)=>{if(args.includes('ls-remote')){calls.push('status');return remote?`${remote}\trefs/heads/main\n`:'';}if(args.includes('fetch')){calls.push('fetch');git('update-ref','refs/remotes/origin/main',remote);return '';}if(args.includes('push')){calls.push('push');remote=args.at(-1).split(':')[0];return '';}return run(exe,r,args,rej,missing,timeout);};
 const preview=operation=>gitRemote(ctx,{root:root.id,operation},false,network);const execute=p=>gitRemote(ctx,{root:root.id,operation:p.operation,confirm:true,fingerprint:p.fingerprint},true,network);
 await test('strict GitHub URL allowlist',()=>{assert(githubURL('https://github.com/example/demo.git'));for(const url of ['https://user:pass@github.com/example/demo.git','http://github.com/example/demo.git','https://github.com.evil.test/example/demo.git','file:///tmp/test.git','https://github.com/example/demo.git?token=x'])assert(!githubURL(url));});
 await test('status is read only',async()=>{const p=await preview('remote-status');assert.equal(p.remoteHead,first);assert.equal(p.head,first);assert(!calls.includes('push'));});
 await test('fetch requires fingerprint and records tracking ref',async()=>{const p=await preview('remote-fetch');await assert.rejects(()=>gitRemote(ctx,{root:root.id,operation:p.operation,confirm:true,fingerprint:'0'.repeat(64)},true,network));await execute(p);assert.equal(git('rev-parse','refs/remotes/origin/main'),first);});
 await test('push preview stale after remote change',async()=>{const p=await preview('remote-push');remote=null;await assert.rejects(()=>execute(p));remote=first;});
 await test('push rejects dirty tree, publishes exact reviewed HEAD without force',async()=>{await writeFile(path.join(project,'a.txt'),'two');await assert.rejects(()=>preview('remote-push'));git('add','a.txt');git('commit','-qm','second');const p=await preview('remote-push');const r=await execute(p);assert.equal(r.remoteHead,git('rev-parse','HEAD'));assert(calls.includes('push'));});
 await test('pull with physical changes blocked',async()=>{const second=git('rev-parse','HEAD');git('reset','--hard',first);git('update-ref','refs/remotes/origin/main',second);await assert.rejects(()=>preview('remote-pull'),/integración segura/);assert.equal(git('rev-parse','HEAD'),first);});
 await test('custom configuration rejected before network',async()=>{git('config','remote.origin.pushurl','https://github.com/other/demo.git');const before=calls.length;await assert.rejects(()=>preview('remote-status'));assert.equal(calls.length,before);git('config','--unset','remote.origin.pushurl');});
 await test('recovery lock blocks network',async()=>{await mkdir(path.join(back,root.id+'.lock'));const before=calls.length;await assert.rejects(()=>preview('remote-fetch'));assert.equal(calls.length,before);});
 console.log(`${n} remote Git tests passed (real local repository, simulated network)`);
}finally{await rm(dir,{recursive:true,force:true});}
