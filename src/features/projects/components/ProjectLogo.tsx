import type { Project } from '../projects.types';
/** Local SVG artwork is displayed as an image, never inserted as markup. */
export function ProjectLogo({project,size=32}:{project:Project;size?:number}){
 if(project.logoSvg) return <img className="pf-project-logo" src={`data:image/svg+xml;charset=utf-8,${encodeURIComponent(project.logoSvg)}`} alt={`Logo de ${project.name}`} width={size} height={size}/>;
 const name=project.name.toLowerCase();
 const mark=/paix/.test(name)?<path d="M8 25V7h11a7 7 0 0 1 0 14h-5v-5h5a2 2 0 0 0 0-4h-6v13Z"/>:/loosh|anim/.test(name)?<path d="M8 5h5v19h14v5H8Z M17 5h5v14h-5Z"/>:/shadex|shader/.test(name)?<path d="m16 2 3.5 10.5L30 16l-10.5 3.5L16 30l-3.5-10.5L2 16l10.5-3.5Z M16 10l-2 6 2 6 2-6Z" fillRule="evenodd"/>:/meme/.test(name)?<path d="M3 26V6h5l8 11L24 6h5v20h-5V14l-8 10-8-10v12Z"/>:/core/.test(name)?<><path d="m16 2 13 7v14l-13 7L3 23V9Z" opacity=".45"/><path d="m16 8 8 4v8l-8 4-8-4v-8Zm0 5-3 2v2l3 2 3-2v-2Z" fillRule="evenodd"/></>:/sanper/.test(name)?<path d="M25 6H12a7 7 0 0 0 0 14h8a2 2 0 0 1 0 4H7v5h13a7 7 0 0 0 0-14h-8a2 2 0 0 1 0-4h13Z"/>:null;
 const initials=project.name.trim().split(/\s+/).slice(0,2).map(w=>w[0]?.toUpperCase()).join('')||'P';
 return <svg className="pf-project-logo" viewBox="0 0 32 32" width={size} height={size} fill="currentColor" role="img" aria-label={`Marca provisional de ${project.name}`}>{mark??<text x="16" y="22" textAnchor="middle" fontSize={initials.length===1?24:17} fontWeight="800">{initials}</text>}</svg>;
}
export async function readProjectLogo(file:File):Promise<string>{
 if(file.size>64*1024)throw new Error('El SVG debe ocupar menos de 64 KB.');
 const raw=await file.text();
 if(/<!DOCTYPE|<!ENTITY/i.test(raw))throw new Error('SVG con declaraciones no admitidas.');
 const doc=new DOMParser().parseFromString(raw,'image/svg+xml');
 if(doc.querySelector('parsererror')||doc.documentElement.localName!=='svg'||doc.documentElement.namespaceURI!=='http://www.w3.org/2000/svg')throw new Error('Selecciona un SVG válido.');
 for(const el of Array.from(doc.querySelectorAll('*'))){
  if(['script','foreignobject','iframe','image','animate','animatetransform','set','style'].includes(el.localName.toLowerCase()))throw new Error('Usa un SVG estático sin scripts, imágenes externas ni estilos incrustados.');
  for(const attr of Array.from(el.attributes)){
   if(/^on/i.test(attr.name)||((attr.localName==='href'||attr.localName==='src')&&!attr.value.startsWith('#'))||Array.from(attr.value.matchAll(/url\(([^)]*)\)/gi)).some(m=>!m[1].trim().replace(/^[\"']/,'').startsWith('#')))throw new Error('El SVG contiene referencias externas o interactivas.');
  }
 }
 return new XMLSerializer().serializeToString(doc.documentElement);
}
