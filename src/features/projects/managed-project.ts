import {inspectZipPaths,scanZip,type FileRecord} from '../development/archive';
import {defaultExclusions,excludedPath} from '../development/workspace-policy';
import type {AgentApplyFile} from '../development/local-agent';
export const frameworks=['React','Vue','Svelte','Vanilla'] as const;
export type Framework=typeof frameworks[number];
export type Language='TypeScript'|'JavaScript';
export const templateFor=(framework:Framework,language:Language)=>framework.toLowerCase()+(language==='TypeScript'?'-ts':'');
export function projectSlug(name:string){const slug=name.normalize('NFKD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[^a-z0-9]+/g,'-').replace(/^-+|-+$/g,'').slice(0,80).replace(/-+$/,'');if(!slug||/^(con|prn|aux|nul|com[1-9]|lpt[1-9])$/.test(slug))throw Error('El nombre no permite crear una ruta de repositorio válida.');return slug;}
export function wrapperCandidate(paths:string[]){const admitted=paths.filter(p=>!excludedPath(p));const root=admitted[0]?.split('/')[0];if(!root||!admitted.every(p=>p.startsWith(root+'/'))||['src','app','lib','public','tests','docs','assets','packages'].includes(root.toLowerCase()))return null;return root;}
export function autoWrapper(paths:string[],candidate:string|null){return !!candidate&&paths.some(p=>['package.json','Cargo.toml','pyproject.toml','project.godot','go.mod','README.md'].includes(p.slice(candidate.length+1))&&p.startsWith(candidate+'/'));}
export async function inspectImport(file:File){const paths=await inspectZipPaths(file);const wrapper=wrapperCandidate(paths);return {wrapper,strip:autoWrapper(paths,wrapper)};}
const base64=(bytes:ArrayBuffer)=>{const u=new Uint8Array(bytes);let s='';for(let i=0;i<u.length;i+=8192)s+=String.fromCharCode(...u.subarray(i,i+8192));return btoa(s);};
export async function prepareImport(file:File,wrapper:string|null){const files:AgentApplyFile[]=[];let total=0,excluded=0;const inventory=await scanZip(file,'',defaultExclusions,()=>excluded++,p=>wrapper&&p.startsWith(wrapper+'/')?p.slice(wrapper.length+1):p,(meta,bytes)=>{total+=meta.size;if(total>32*1024*1024)throw Error('La importación inicial admite hasta 32 MiB de archivos fuente.');files.push({path:meta.path,before:null,after:meta.sha256,size:meta.size,data:base64(bytes)});});return {files,inventory,excluded};}
export function detectTechnologies(files:FileRecord[],packageText?:string){const result=new Set<string>();const paths=files.map(f=>f.path);let deps:Record<string,unknown>={};try{const p=JSON.parse(packageText??'{}');deps={...p.dependencies,...p.devDependencies};}catch{/* no assumption */}for(const [key,label] of Object.entries({react:'React',vue:'Vue',svelte:'Svelte',vite:'Vite',typescript:'TypeScript',expo:'Expo','react-native':'React Native',electron:'Electron',vitest:'Vitest',next:'Next.js',express:'Express'}))if(Object.hasOwn(deps,key))result.add(label);if(paths.some(p=>/\.tsx?$/.test(p)))result.add('TypeScript');if(paths.some(p=>/\.[cm]?jsx?$/.test(p)))result.add('JavaScript');if(paths.some(p=>p.endsWith('.py')))result.add('Python');if(paths.some(p=>p.endsWith('.rs')))result.add('Rust');if(paths.includes('project.godot'))result.add('Godot');return [...result];}

/** Only expose explicitly managed roots not already associated with a workspace. */
export function recoverableManagedRoots<T extends {id:string;name:string;managed?:boolean}>(roots:readonly T[],boundHandles:readonly (string|undefined)[]):T[]{
 const bound=new Set(boundHandles);return roots.filter(r=>r.managed===true&&!bound.has('agent:'+r.id));
}
