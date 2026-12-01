import path from 'node:path';
import {mkdir,lstat,realpath,readdir,mkdtemp,rename,rm,readFile,writeFile} from 'node:fs/promises';
import {execFile} from 'node:child_process';
import {promisify} from 'node:util';
import {validateApply} from './safe-apply.mjs';
const exec=promisify(execFile);
const canonical=p=>process.platform==='win32'?p.toLowerCase():p;
const overlaps=(a,b)=>[path.relative(canonical(a),canonical(b)),path.relative(canonical(b),canonical(a))].some(r=>!r||(!path.isAbsolute(r)&&r!=='..'&&!r.startsWith('..'+path.sep)));
const identity=s=>`${s.dev}:${s.ino}`;
export const validSlug=s=>typeof s==='string'&&/^[a-z0-9][a-z0-9-]{0,79}$/.test(s)&&!/^(con|prn|aux|nul|com[1-9]|lpt[1-9])$/.test(s);
export const templates=['react-ts','react','vanilla-ts','vanilla','vue-ts','vue','svelte-ts','svelte'];
export async function authorizeManagedDir(input,roots,backupPath){
 if(!path.isAbsolute(input)||path.resolve(input)===path.parse(input).root)throw Error('La carpeta gestionada debe ser absoluta y exclusiva.');
 await mkdir(input,{recursive:true});const root=await realpath(input),s=await lstat(input);
 if(!s.isDirectory()||s.isSymbolicLink()||canonical(root)!==canonical(path.resolve(input)))throw Error('Carpeta gestionada redirigida.');
 if([...roots.values()].some(r=>overlaps(root,r.root))||backupPath&&overlaps(root,await realpath(backupPath)))throw Error('La carpeta gestionada no debe solaparse con otras raíces autorizadas ni respaldos.');
 return {root,identity:identity(s)};
}
async function check(m){const s=await lstat(m.root);if(!s.isDirectory()||s.isSymbolicLink()||identity(s)!==m.identity||canonical(await realpath(m.root))!==canonical(m.root))throw Error('La carpeta gestionada cambió.');}
export async function managedPaths(m){await check(m);const out=[];for(const e of await readdir(m.root,{withFileTypes:true})){if(!e.isDirectory()||!validSlug(e.name))continue;const p=path.join(m.root,e.name);try{const g=await lstat(path.join(p,'.git'));if(g.isDirectory()&&!g.isSymbolicLink()&&canonical(await realpath(p))===canonical(p))out.push(p);}catch(e){if(e.code!=='ENOENT')throw e;}}return out;}
// Refresh as a single catalog transaction. Never substitute a new identity for an old ID.
export async function refreshManagedRoots(managed,roots,authorizeRoots){
 const discovered=await authorizeRoots(await managedPaths(managed));
 await check(managed);
 const external=[...roots].filter(([,r])=>canonical(path.dirname(r.root))!==canonical(managed.root));
 const next=new Map(external);
 for(const [id,r] of discovered){if(canonical(path.dirname(r.root))!==canonical(managed.root)||!validSlug(r.name))throw Error('Repositorio gestionado redirigido.');if([...external].some(([,e])=>overlaps(e.root,r.root)))throw Error('Repositorio gestionado solapado con una raíz externa.');next.set(id,r);}
 roots.clear();for(const [id,r] of next)roots.set(id,r);
 return discovered.size;
}
export async function authorizeNpm(input){if(!path.isAbsolute(input))throw Error('--npm-cli requiere ruta absoluta a npm-cli.js.');const p=await realpath(input);if(path.basename(p)!=='npm-cli.js'||!(await lstat(p)).isFile())throw Error('npm-cli.js inválido.');return p;}
async function runNpm(npmCli,stage,slug,template,nodeExecutable=process.execPath){await exec(nodeExecutable,[npmCli,'create','--yes','vite@latest',slug,'--','--template',template,'--no-interactive','--no-immediate'],{cwd:stage,shell:false,windowsHide:true,timeout:120000,maxBuffer:1024*1024,env:{...process.env,CI:'1',npm_config_yes:'true'}});}
async function initGit(executable,cwd){const env=Object.fromEntries(Object.entries(process.env).filter(([k])=>!/^GIT_/i.test(k)));await exec(executable,['init','--initial-branch=main','--template='],{cwd,shell:false,windowsHide:true,timeout:10000,env:{...env,GIT_CONFIG_NOSYSTEM:'1',GIT_CONFIG_GLOBAL:process.platform==='win32'?'NUL':'/dev/null'}});}
export async function createManagedProject({managed,body,parts,reject,gitExecutable,npmCli,nodeExecutable=process.execPath,authorizeRoots,roots,scaffold=runNpm}){
 if(!body||!validSlug(body.slug)||!['new','existing'].includes(body.origin))reject(400,'Nombre de repositorio inválido.');
 if(!gitExecutable)reject(409,'Configura --git-executable para inicializar repositorios gestionados.');
 if(body.origin==='new'&&(!npmCli||!templates.includes(body.template)))reject(400,'Plantilla Vite o npm no autorizado.');
 const rows=body.origin==='existing'?validateApply({deliveryId:'initial-import',files:body.files},parts,reject):[];
 if(rows.some(r=>r.before!==null))reject(400,'La importación inicial solo admite archivos nuevos.');
 await check(managed);const target=path.join(managed.root,body.slug);
 const ensureFree=async()=>{if((await readdir(managed.root)).some(n=>n.toLowerCase()===body.slug))reject(409,'Ya existe un repositorio con ese nombre. No se sobrescribirá.');};await ensureFree();
 const stage=await mkdtemp(path.join(managed.root,'.glass-stage-'));const work=path.join(stage,body.slug);
 try{
  if(body.origin==='new'){try{await scaffold(npmCli,stage,body.slug,body.template,nodeExecutable);}catch{reject(409,'npm create vite no pudo completar la plantilla. Comprueba la red, Node y npm.');}const s=await lstat(work);if(!s.isDirectory()||s.isSymbolicLink())reject(409,'El generador no creó el repositorio esperado.');const pkg=JSON.parse(await readFile(path.join(work,'package.json'),'utf8'));if(pkg.name!==body.slug)reject(409,'El generador devolvió un nombre inesperado.');}
  else {await mkdir(work);for(const row of rows){const dest=path.join(work,...row.path.split('/'));await mkdir(path.dirname(dest),{recursive:true});await writeFile(dest,row.bytes,{flag:'wx'});}}
  // Imported Git metadata is never copied. No package installation or imported scripts executed.
  await initGit(gitExecutable,work);await check(managed);await ensureFree();await rename(work,target);
  const discovered=await authorizeRoots([target]);for(const [id,r] of discovered)roots.set(id,r);
  const r=[...discovered.values()][0];return {id:r.id,name:r.name,origin:body.origin};
 }finally{await rm(stage,{recursive:true,force:true}).catch(()=>{});}
}
