// Attach a verified empty GitHub repository without replacing existing configuration.
import {createHash} from 'node:crypto';
import {lstat} from 'node:fs/promises';
import path from 'node:path';
import {inspectGit,plainRepository,run} from './git-integration.mjs';
import {githubURL} from './git-remote.mjs';
import {backupRoot} from './safe-apply.mjs';
async function exists(p){try{await lstat(p);return true;}catch(e){if(e.code==='ENOENT')return false;throw e;}}
export async function gitSetup(ctx,body,execute=false,runGit=run){
 const {root,executable,reject,backup,resolveEntry}=ctx;
 if(!body||body.operation!=='remote-setup'||Object.keys(body).some(k=>!['root','operation','url','confirm','fingerprint'].includes(k))||!githubURL(body.url))reject(400,'Introduce una URL HTTPS de GitHub terminada en .git, sin credenciales.');
 await backupRoot(backup);await resolveEntry(root,'',true);
 const dir=path.join(root.root,'.git');
 if(await exists(path.join(backup.root,root.id+'.lock')))reject(409,'Recuperación pendiente.');
 const git=(args)=>runGit(executable,root,args,reject,false,30000);
 const hasGit=await exists(dir);let raw='',state=null,identity=null;
 if(hasGit){
  identity=await plainRepository(root,resolveEntry,reject);
  for(const marker of ['index.lock','HEAD.lock','config.lock','MERGE_HEAD','CHERRY_PICK_HEAD','REVERT_HEAD','rebase-merge','rebase-apply','sequencer','BISECT_START'])if(await exists(path.join(dir,marker)))reject(409,'Git está ocupado o tiene una operación pendiente.');
  raw=await git(['config','--local','--no-includes','--list','-z']);
  const entries=raw.split('\0').filter(Boolean).map(s=>{const i=s.indexOf('\n');return [s.slice(0,i),s.slice(i+1)];});
  if(entries.some(([k])=>!(/^(core\.(repositoryformatversion|filemode|bare|logallrefupdates|ignorecase|precomposeunicode|autocrlf|symlinks|longpaths)|user\.(name|email)|extensions\.objectformat)$/i.test(k))))reject(409,'Ya existe un remoto u otra configuración Git. No se reemplazará automáticamente.');
  state=await inspectGit(ctx);if(!state.branch||state.branch!=='main')reject(409,'La conexión inicial requiere la rama main. No se renombrará una rama existente.');
 }
 const network=['-c','protocol.allow=never','-c','protocol.https.allow=always','-c','http.followRedirects=false','-c','credential.helper=','-c','credential.helper=manager','-c','credential.interactive=never','ls-remote',body.url];
 if((await git(network)).trim())reject(409,'El repositorio remoto no está vacío. No se fusionarán ni sobrescribirán historiales.');
 const fingerprint=createHash('sha256').update(JSON.stringify({root:root.id,url:body.url,hasGit,identity,raw,head:state?.head??null,branch:state?.branch??'main'})).digest('hex');
 const proposal={rootId:root.id,operation:'remote-setup',url:body.url,branch:'main',head:state?.head??null,initialize:!hasGit,fingerprint};
 if(!execute)return proposal;
 if(body.confirm!==true||body.fingerprint!==fingerprint)reject(409,'La propuesta cambió. Vuelve a comprobar el repositorio.');
 await resolveEntry(root,'',true);if(await exists(path.join(backup.root,root.id+'.lock'))||await exists(dir)!==hasGit)reject(409,'La raíz o el estado Git cambió.');
 if(hasGit){if(await plainRepository(root,resolveEntry,reject)!==identity||await git(['config','--local','--no-includes','--list','-z'])!==raw)reject(409,'Configuración Git modificada.');}
 else await git(['init','--initial-branch=main','--template=']);
 // git remote add refuses existing origin; no overwrite or force.
 await git(['remote','add','origin',body.url]);
 const result=await inspectGit(ctx);
 const configured=await git(['config','--local','--no-includes','--get-all','remote.origin.url']);
 if(configured.trim()!==body.url||result.branch!=='main'||result.head!==proposal.head)reject(409,'Conexión incierta. Inspecciona Git antes de repetir.');
 return {...proposal,result,completedAt:new Date().toISOString()};
}
