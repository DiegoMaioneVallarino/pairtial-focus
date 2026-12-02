// Explicit developer command. No automatic installation or project scripts.
import {readFileSync,existsSync,readdirSync,writeFileSync,mkdtempSync,rmSync} from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {spawnSync} from 'node:child_process';
import {detectTools} from '../desktop/engine.mjs';
import {inspectTools} from '../desktop/environment.mjs';
const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..');
const json=p=>JSON.parse(readFileSync(p,'utf8'));
export function dependencyInventory(dir){
 const pkg=json(path.join(dir,'package.json')),lock=json(path.join(dir,'package-lock.json')),direct={...pkg.dependencies,...pkg.devDependencies};
 return Object.entries(direct).map(([name,requested])=>{const entry=lock.packages?.['node_modules/'+name];let installed=null;try{installed=json(path.join(dir,'node_modules',name,'package.json')).version??null;}catch{}return {name,requested,locked:entry?.version??null,installed,state:!entry?'unlocked':!installed?'missing':installed===entry.version?'matches-lock':'mismatch'};});
}
export function runCheck(name,exe,args,cwd,timeout=180000){
 const env={...process.env};for(const k of Object.keys(env))if(['NODE_OPTIONS','ELECTRON_RUN_AS_NODE'].includes(k.toUpperCase()))delete env[k];
 const r=spawnSync(exe,args,{cwd,env,encoding:'utf8',timeout,maxBuffer:8*1024*1024,windowsHide:true,shell:false});
 return {name,state:r.status===0?'passed':'failed',exitCode:r.status,error:r.error?.message??null,output:((r.stdout??'')+'\n'+(r.stderr??'')).trim().slice(-40000)};
}
export async function verify({execute=false}={}){
 const checks=[],dependencies={frontend:dependencyInventory(root),desktop:dependencyInventory(path.join(root,'desktop'))};
 const tools=await detectTools();const versions=await inspectTools(tools,root);const add=(name,state,detail)=>checks.push({name,state,detail});
 for(const [area,rows] of Object.entries(dependencies))add(area+' dependencies',rows.every(r=>r.state==='matches-lock')?'passed':'failed','Direct dependencies compared with lockfile; not a compatibility proof.');
 for(const t of versions)add(t.name,t.state==='available'?'passed':'failed',t.version??t.state);
 for(const dir of ['agent','desktop','scripts'])for(const f of readdirSync(path.join(root,dir)).filter(f=>/\.(mjs|cjs)$/.test(f)))checks.push(runCheck(dir+'/'+f,process.execPath,['--check',path.join(root,dir,f)],root,10000));
 let scratch;try{scratch=mkdtempSync(path.join(root,'.glass-health-'));writeFileSync(path.join(scratch,'probe'),'glass-health');add('workspace read/write',readFileSync(path.join(scratch,'probe'),'utf8')==='glass-health'?'passed':'failed','Temporary probe in Glass source root, not a project.');}catch(e){add('workspace read/write','failed',e.message);}finally{if(scratch)rmSync(scratch,{recursive:true,force:true});}
 const tsc=path.join(root,'node_modules','typescript','bin','tsc'),vite=path.join(root,'node_modules','vite','bin','vite.js');
 const electron=path.join(root,'desktop','node_modules','electron','path.txt');
 if(execute){
  checks.push(existsSync(tsc)?runCheck('TypeScript',process.execPath,[tsc,'-b','--force'],root):{name:'TypeScript',state:'blocked',detail:'Local compiler missing. Run npm ci.'});
  checks.push(checks.at(-1).state==='passed'&&existsSync(vite)?runCheck('Vite production build',process.execPath,[vite,'build'],root):{name:'Vite production build',state:'blocked',detail:'TypeScript must pass and local Vite must exist.'});
  checks.push(runCheck('Automated suites',process.execPath,['tests/run-suites.mjs'],root,300000));
  if(existsSync(electron)){const bin=path.resolve(path.dirname(electron),'dist',readFileSync(electron,'utf8').trim());const base=path.join(path.dirname(electron),'dist')+path.sep;checks.push(bin.startsWith(base)&&existsSync(bin)?runCheck('Electron binary version',bin,['--version'],root,15000):{name:'Electron binary version',state:'blocked',detail:'Electron distribution missing or invalid.'});}else add('Electron binary version','blocked','Run npm --prefix desktop ci.');
 }else for(const n of ['TypeScript','Vite production build','Automated suites','Electron binary version'])add(n,'not-run','Use npm run health:verify.');
 add('Electron GUI / Windows acceptance','not-run','Manual launch and GUI acceptance required; binary version is not GUI validation.');
 return {schema:1,version:json(path.join(root,'package.json')).version,checkedAt:new Date().toISOString(),platform:process.platform,arch:process.arch,node:process.version,dependencies,checks};
}
if(process.argv[1]&&path.resolve(process.argv[1])===fileURLToPath(import.meta.url)){
 const report=await verify({execute:process.argv.includes('--verify')});const output=path.join(root,'build-health-report.json');writeFileSync(output,JSON.stringify(report,null,2));for(const c of report.checks)console.log(`${c.state.padEnd(8)} ${c.name}`);console.log('Report: '+output);if(report.checks.some(c=>['failed','blocked'].includes(c.state)))process.exitCode=1;
}
