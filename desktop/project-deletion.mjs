import path from 'node:path';
import {lstat,realpath} from 'node:fs/promises';
import os from 'node:os';
const norm=p=>process.platform==='win32'?p.toLowerCase():p;
const inside=(a,b)=>{const r=path.relative(norm(a),norm(b));return !r||(!path.isAbsolute(r)&&r!=='..'&&!r.startsWith('..'+path.sep));};
export async function deletionTarget({rootId,roots,managed,local,base,authorizeRoots}){
 const r=roots.get(rootId);if(!r)throw Error('Proyecto no autorizado o no disponible.');
 const managedChild=norm(path.dirname(r.root))===norm(managed.root);
 if(!managedChild&&!local.has(rootId))throw Error('Solo se pueden eliminar carpetas gestionadas o importadas explícitamente.');
 const st=await lstat(r.root);if(!st.isDirectory()||st.isSymbolicLink()||norm(await realpath(r.root))!==norm(r.root)||!(await authorizeRoots([r.root])).has(rootId))throw Error('La identidad de la carpeta cambió.');
 if(r.root===path.parse(r.root).root||inside(r.root,base)||inside(r.root,os.homedir())||(!managedChild&&inside(base,r.root)))throw Error('Carpeta protegida.');
 if([...roots.values()].some(x=>x.id!==rootId&&(inside(x.root,r.root)||inside(r.root,x.root))))throw Error('Carpeta compartida o solapada.');
 if(!managedChild){let marker=false;for(const name of ['package.json','.git','Cargo.toml','pyproject.toml','go.mod','pom.xml','build.gradle']){try{const s=await lstat(path.join(r.root,name));if(!s.isSymbolicLink()&&(s.isFile()||s.isDirectory()))marker=true;}catch(e){if(e.code!=='ENOENT')throw e;}}if(!marker)throw Error('No se reconoce una carpeta de proyecto.');}
 return r;
}
