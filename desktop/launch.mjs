import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {readFileSync} from 'node:fs';
import {spawn} from 'node:child_process';
export function electronEnvironment(env){const clean={...env};for(const key of Object.keys(clean))if(['NODE_OPTIONS','ELECTRON_RUN_AS_NODE'].includes(key.toUpperCase()))delete clean[key];return clean;}
const here=path.dirname(fileURLToPath(import.meta.url));
if(process.argv[1]&&path.resolve(process.argv[1])===fileURLToPath(import.meta.url)){
 try{const pkgDir=path.join(here,'node_modules','electron');const pkg=JSON.parse(readFileSync(path.join(pkgDir,'package.json'),'utf8'));const bin=typeof pkg.bin==='string'?pkg.bin:pkg.bin?.electron;if(typeof bin!=='string')throw Error('No se encontró el lanzador de Electron.');const cli=path.resolve(pkgDir,bin);if(!cli.startsWith(pkgDir+path.sep))throw Error('Lanzador de Electron inválido.');
 const child=spawn(process.execPath,[cli,'.'],{cwd:here,env:electronEnvironment(process.env),stdio:'inherit',shell:false});child.once('error',e=>{console.error(e.message);process.exitCode=1;});child.once('exit',(code,signal)=>{process.exitCode=code??(signal?1:0);});
 }catch(e){console.error('No se pudo abrir Glass: '+e.message);process.exitCode=1;}
}
