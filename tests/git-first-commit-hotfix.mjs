import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {mkdtemp,mkdir,writeFile,readFile,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import path from 'node:path';
import {authorizeRoots,protectedPath} from '../agent/local-agent.mjs';
import {authorizeBackupDir} from '../agent/safe-apply.mjs';
import {authorizeGit,run,inspectGit} from '../agent/git-integration.mjs';
import {gitOperation} from '../agent/git-operations.mjs';
const temp=await mkdtemp(path.join(tmpdir(),'glass-identity-')),home=path.join(temp,'home'),repo=path.join(temp,'repo'),back=path.join(temp,'backup');
const old={HOME:process.env.HOME,USERPROFILE:process.env.USERPROFILE,XDG_CONFIG_HOME:process.env.XDG_CONFIG_HOME};
const executable=await authorizeGit(process.env.PF_TEST_GIT??'/usr/bin/git');const reject=(status,message)=>{throw Object.assign(Error(message),{status});};
try{
 await Promise.all([mkdir(home),mkdir(repo),mkdir(back)]);process.env.HOME=home;process.env.USERPROFILE=home;process.env.XDG_CONFIG_HOME=path.join(home,'.config');
 const git=(...args)=>execFileSync(executable,args,{cwd:repo,encoding:'utf8'}).trim();git('init','-q','-b','main');git('remote','add','origin','https://github.com/example/empty.git');
 await writeFile(path.join(repo,'main.txt'),'initial');const roots=await authorizeRoots([repo]),root=[...roots.values()][0],backup=await authorizeBackupDir(back,roots);const ctx={root,backup,executable,reject,protectedPath,parts:p=>p.split('/'),resolveEntry:async()=>repo,read:async(r,p)=>({buffer:await readFile(path.join(r.root,p))})};const input={operation:'build-commit',branch:'main',message:'Initial commit',paths:['main.txt']};
 assert.equal((await inspectGit(ctx)).head,null);await assert.rejects(()=>gitOperation(ctx,input),/Identidad Git no disponible/);assert.equal(git('ls-files'),'');console.log('PASS missing identity rejected before staging in unborn main');
 await writeFile(path.join(home,'.gitconfig'),'[user]\n name = Global Test\n email = global@example.invalid\n[core]\n hooksPath = /never-enable-global-hooks\n');
 const first=await gitOperation(ctx,input);assert.equal(first.head,null);assert.equal(git('ls-files'),'');console.log('PASS global-only identity supports read-only first commit preview');
 git('config','--global','user.name','Changed Author');await assert.rejects(()=>gitOperation(ctx,{...input,confirm:true,fingerprint:first.fingerprint},true),/desactualizada/);assert.equal(git('ls-files'),'');console.log('PASS changed author invalidates reviewed proposal');
 const next=await gitOperation(ctx,input);const result=await gitOperation(ctx,{...input,confirm:true,fingerprint:next.fingerprint},true);assert.ok(result.result.head);assert.equal(git('log','-1','--format=%an <%ae>'),'Changed Author <global@example.invalid>');assert.equal(git('show','HEAD:main.txt'),'initial');assert.equal(await run(executable,root,['config','--local','--get','user.name'],reject,true),null);console.log('PASS real first commit uses global author without writing local config');
 await assert.rejects(()=>run(executable,root,['rev-parse','--verify','missing-revision'],reject),/git rev-parse:.*fatal:/s);console.log('PASS failed Git command reports subcommand and original diagnostic');
}finally{for(const [k,v] of Object.entries(old)){if(v===undefined)delete process.env[k];else process.env[k]=v;}await rm(temp,{recursive:true,force:true});}
