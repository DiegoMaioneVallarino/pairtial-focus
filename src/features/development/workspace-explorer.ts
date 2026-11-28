import {record,safePath,type FileRecord} from './archive';
import {excludedPath} from './workspace-policy';
import type {DirectoryHandle} from './workspace-binding';
export interface TreeNode {name:string;path:string;kind:'directory'|'file';children:TreeNode[];file?:FileRecord}
export const previewLimit=512*1024;
export function filterFiles(files:readonly FileRecord[],query:string){const terms=query.trim().toLowerCase().split(/\s+/).filter(Boolean);return files.filter(f=>terms.every(t=>f.path.toLowerCase().includes(t)));}
export function buildFileTree(files:readonly FileRecord[]):TreeNode[]{
 const root:TreeNode[]=[];const maps=new Map<string,TreeNode>();
 for(const file of files){const parts=safePath(file.path).split('/');let children=root;for(let i=0;i<parts.length;i++){const path=parts.slice(0,i+1).join('/'),kind=i===parts.length-1?'file':'directory';let node=maps.get(path);if(node&&node.kind!==kind)throw new Error('Colisión de archivo y carpeta: '+path);if(!node){node={name:parts[i],path,kind,children:[],...(kind==='file'?{file}: {})};maps.set(path,node);children.push(node);}children=node.children;}}
 const sort=(nodes:TreeNode[])=>{nodes.sort((a,b)=>a.kind===b.kind?a.name.localeCompare(b.name):a.kind==='directory'?-1:1);nodes.forEach(n=>sort(n.children));};sort(root);return root;
}
export function fileLanguage(path:string){const ext=path.split('.').pop()?.toLowerCase();const types:Record<string,string>={ts:'TypeScript',tsx:'TypeScript JSX',js:'JavaScript',jsx:'JavaScript JSX',json:'JSON',css:'CSS',scss:'SCSS',html:'HTML',md:'Markdown',py:'Python',rs:'Rust',go:'Go',java:'Java',cpp:'C++',c:'C',h:'C/C++',gd:'GDScript',glsl:'GLSL',svg:'SVG',xml:'XML',yaml:'YAML',yml:'YAML',txt:'Texto'};return types[ext??'']??'Archivo';}
export type FilePreview={kind:'text'|'binary'|'large';size:number;modifiedAt:number;sha256?:string;text?:string};
export class WorkspaceFileMissing extends Error {}
export async function readWorkspaceFile(root:DirectoryHandle,path:string,rules:readonly string[]):Promise<FilePreview>{
 const parts=safePath(path).split('/');if(excludedPath(path,rules))throw new Error('Ruta protegida o excluida.');let dir=root;
 for(let i=0;i<parts.length;i++){let found:DirectoryHandle|{kind:'file';name:string;getFile():Promise<File>}|undefined;for await(const entry of dir.values()){if(entry.name===parts[i]){found=entry;break;}}if(!found)throw new WorkspaceFileMissing('El archivo ya no existe en la ruta registrada.');if(i<parts.length-1){if(found.kind!=='directory')throw new Error('La estructura de la carpeta cambió.');dir=found;continue;}if(found.kind!=='file')throw new Error('La ruta ya no corresponde a un archivo.');const file=await found.getFile();const meta={size:file.size,modifiedAt:file.lastModified};if(file.size>previewLimit)return {...meta,kind:'large'};const bytes=await file.arrayBuffer();if(bytes.byteLength>previewLimit)return {...meta,kind:'large'};const {sha256}=await record(path,bytes);let text:string;try{text=new TextDecoder('utf-8',{fatal:true,ignoreBOM:true}).decode(bytes);}catch{return {...meta,sha256,kind:'binary'};}if(/[\x00-\x08\x0b\x0c\x0e-\x1f]/.test(text))return {...meta,sha256,kind:'binary'};return {...meta,sha256,kind:'text',text};}
 throw new Error('Ruta vacía.');
}
