import assert from 'node:assert/strict';
import {nativeCommands,nativeSpawnSpec,nativeTools} from '../agent/native-developer.mjs';
import {createCommandRunner,authorizeCommands} from '../agent/command-runner.mjs';
import {mkdtemp,writeFile,mkdir,stat,rm} from 'node:fs/promises';
import path from 'node:path';import {tmpdir} from 'node:os';
const tmp=await mkdtemp(path.join(tmpdir(),'glass-native-'));let n=0;
const test=async(name,fn)=>{await fn();console.log('PASS',name);n++;};
const root={id:'demo',root:path.join(tmp,'project with spaces')};const tools={cmd:'C:\\Windows\\System32\\cmd.exe',powershell:'C:\\Windows\\System32\\WindowsPowerShell\\v1.0\\powershell.exe',nodeExecutable:'C:\\Program Files\\nodejs\\node.exe',npmCli:'C:\\Program Files\\nodejs\\node_modules\\npm\\bin\\npm-cli.js'};
const manifest={scripts:{dev:'vite'},devDependencies:{vite:'8.0.0'}};const reject=(status,msg)=>{throw Object.assign(Error(msg),{status});};
try{
 await mkdir(root.root);const pkg=path.join(root.root,'package.json');await writeFile(pkg,JSON.stringify(manifest));
 const resolveEntry=async(r,p)=>{assert.equal(r,root);const current=path.join(root.root,p);return {current,stat:await stat(current)};};
 await test('no native actions without explicit desktop capability',()=>assert.deepEqual(nativeCommands(root,undefined,manifest),[]));
 await test('Vite dev, explicit npm install and manual CMD fixed actions',()=>{const cmds=nativeCommands(root,tools,manifest,'hash');assert.deepEqual(cmds.map(c=>c.id),['native-terminal','native-install','native-dev']);const dev=cmds[2];assert.equal(dev.mode,'server');assert.equal(dev.serverPort,5173);assert.equal(dev.args.at(-1),'--strictPort');assert.equal(dev.nativeConsole,true);});
 await test('unsupported scripts and managers do not get automatic dev action',()=>{for(const m of [{scripts:{dev:'vite && malicious'},devDependencies:{vite:'1'}},{...manifest,packageManager:'pnpm@10'},{...manifest,workspaces:['x']},null])assert(!nativeCommands(root,tools,m).some(c=>c.id==='native-dev'));});
 await test('fixed launcher opens new console and does not interpolate project path into command',()=>{for(const c of nativeCommands(root,tools,manifest)){const s=nativeSpawnSpec({...c,args:['INJECT & exit']},root,tools);assert.equal(s.executable,tools.powershell);assert.equal(s.options.shell,false);assert.equal(s.options.env.GLASS_DEV_ROOT,root.root);assert(!s.options.env.GLASS_DEV_LINE.includes('INJECT'));const script=Buffer.from(s.args.at(-1),'base64').toString('utf16le');assert.match(script,/Start-Process/);assert.match(script,/WaitForExit/);assert(!script.includes(root.root));assert(!script.includes('RedirectStandardOutput'));}});
 await test('manual terminal available without npm tools',()=>assert.deepEqual(nativeCommands(root,{cmd:tools.cmd,powershell:tools.powershell},manifest).map(c=>c.id),['native-terminal']));
 const runner=createCommandRunner(new Map(),undefined,tools);
 await test('dynamic commands available for newly authorized roots, stale revision rejected',async()=>{const list=await runner.list(root,resolveEntry);const dev=list.commands.find(c=>c.id==='native-dev');await writeFile(pkg,JSON.stringify({...manifest,name:'changed'}));await assert.rejects(runner.start(root,{commandId:dev.id,revision:dev.revision,confirm:true},resolveEntry,reject),{status:400});});
 await test('native actions reject parallel and missing confirmation before process creation',async()=>{const dev=(await runner.list(root,resolveEntry)).commands.find(c=>c.id==='native-dev');await assert.rejects(runner.start(root,{commandId:dev.id,revision:dev.revision,confirm:true,parallel:true},resolveEntry,reject),{status:400});await assert.rejects(runner.start(root,{commandId:dev.id,revision:dev.revision},resolveEntry,reject),{status:400});assert.equal(runner.busy(),false);});
 await test('explicit command config cannot override reserved native action IDs',async()=>{const config=path.join(tmp,'commands.json');await writeFile(config,JSON.stringify([{root:root.root,id:'native-dev',label:'override',executable:'node',args:[],timeoutMs:1000}]));await assert.rejects(authorizeCommands(config,new Map([[root.id,root]])));});
 if(process.platform!=='win32')await test('native tools are Windows only',async()=>assert.equal(await nativeTools(),undefined));
 console.log(`${n} native developer contract tests passed (no Windows process launch on Linux).`);
}finally{await rm(tmp,{recursive:true,force:true});}
