import path from 'node:path';
import {readFile,lstat,realpath,writeFile,rename,unlink} from 'node:fs/promises';
import {randomUUID} from 'node:crypto';
const norm=p=>process.platform==='win32'?p.toLowerCase():p;
const same=(a,b)=>norm(a)===norm(b);
const inside=(a,b)=>{const r=path.relative(norm(a),norm(b));return !r||(!path.isAbsolute(r)&&r!=='..'&&!r.startsWith('..'+path.sep));};
const overlap=(a,b)=>inside(a,b)||inside(b,a);
export async function localProjectRegistry(base,roots,authorizeRoots,warnings){
 const file=path.join(base,'glass-local-projects.json');let entries=[];
 try{const s=await lstat(file);if(!s.isFile()||s.isSymbolicLink()||s.size>262144)throw Error('Registro local inválido.');entries=JSON.parse(await readFile(file,'utf8'));if(!Array.isArray(entries)||entries.length>200||entries.some(e=>!e||typeof e.path!=='string'||!path.isAbsolute(e.path)||typeof e.id!=='string'||!/^[a-f0-9]{64}$/.test(e.id)))throw Error('Registro local inválido.');}catch(e){if(e.code!=='ENOENT')throw e;}
 async function resolve(input){const s=await lstat(input);if(!s.isDirectory()||s.isSymbolicLink()||!same(await realpath(input),path.resolve(input)))throw Error('Selecciona una carpeta real, sin redirecciones.');const r=[...(await authorizeRoots([input])).values()][0];if(overlap(base,r.root))throw Error('Selecciona una carpeta externa a Glass.');return r;}
 for(const entry of entries){try{const r=await resolve(entry.path);if(r.id!==entry.id)throw Error('Identidad de carpeta distinta.');if([...roots.values()].some(x=>x.id!==r.id&&overlap(x.root,r.root)))throw Error('Carpetas solapadas.');roots.set(r.id,r);}catch{warnings.push('Proyecto local no disponible: '+path.basename(entry.path));}}
 async function persist(next){const tmp=file+'.'+randomUUID()+'.tmp';try{await writeFile(tmp,JSON.stringify(next,null,2),{flag:'wx',mode:0o600});await rename(tmp,file);}finally{await unlink(tmp).catch(()=>{});}entries=next;}
 return {has:id=>entries.some(e=>e.id===id),async remove(id){if(entries.some(e=>e.id===id))await persist(entries.filter(e=>e.id!==id));roots.delete(id);},async add(input){const r=await resolve(input);if([...roots.values()].some(x=>x.id!==r.id&&overlap(x.root,r.root)))throw Error('La carpeta se solapa con otro proyecto autorizado.');if(entries.some(e=>overlap(e.path,r.root)&&e.id!==r.id))throw Error('Existe una referencia anterior a esa carpeta. No se reemplazará automáticamente.');if(!entries.some(e=>e.id===r.id)){if(entries.length>=200)throw Error('Límite de 200 carpetas locales.');const next=[...entries,{id:r.id,path:r.root}];const tmp=file+'.'+randomUUID()+'.tmp';try{await writeFile(tmp,JSON.stringify(next,null,2),{flag:'wx',mode:0o600});await rename(tmp,file);}finally{await unlink(tmp).catch(()=>{});}entries=next;}roots.set(r.id,r);return {id:r.id,name:r.name,path:r.root};}};
}
