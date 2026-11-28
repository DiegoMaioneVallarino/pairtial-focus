/** Shared read/import policy. No filesystem writes in Workspace Binding. */
export const protectedNames=['.git','node_modules','dist','build','coverage','.next','.cache','.vite','.turbo','.svn','.hg','__pycache__','.venv'];
export const defaultExclusions=['.idea','.vscode','*.log','*.tmp'];
export const workspaceLimits={files:2500,fileBytes:50*1024*1024,totalBytes:200*1024*1024,metadataBytes:600*1024};
export interface WorkspaceBinding { rootName:string; handleId?:string; mode:'handle'|'manual'; boundAt:string; scannedAt:string; exclusions:string[] }
export function parseExclusions(input:string):string[]{
 const rules=[...new Set(input.split(/\r?\n/).map(x=>x.trim()).filter(Boolean))];
 if(rules.length>50 || rules.some(x=>x.length>200||/[\\:\x00-\x1f]/.test(x)||x.startsWith('/')||x.split('/').some(p=>!p||p==='.'||p==='..')||x.includes('**')))throw new Error('Usa nombres, rutas relativas o comodines simples (* y ?), hasta 50 reglas.');
 return rules;
}
export function excludedPath(path:string,rules:readonly string[]=defaultExclusions):boolean{
 const parts=path.toLowerCase().split('/');
 if(parts.some(p=>protectedNames.includes(p)||p.startsWith('.pairtial-apply-')||p==='.env'||(p.startsWith('.env.')&&!['.env.example','.env.sample','.env.template'].includes(p))||['.npmrc','.pypirc','.netrc','id_rsa','id_ed25519'].includes(p)||/\.(pem|key|p12|pfx)$/.test(p)))return true;
 return rules.some(rule=>{
  const pattern=rule.toLowerCase().split('').map(c=>c==='*'?'[^/]*':c==='?'?'[^/]':c.replace(/[.*+?^${}()|[\]\\]/g,'\\$&')).join('');
  const re=new RegExp(`^${pattern}$`);
  return rule.includes('/')?parts.some((_,i)=>re.test(parts.slice(0,i+1).join('/'))):parts.some(p=>re.test(p));
 });
}
export function hasBaseline(w:{baseline:unknown[];binding?:WorkspaceBinding}){return !!w.binding||w.baseline.length>0;}
export function validateInventory(files:readonly {path:string;size:number}[]){
 if(files.length>workspaceLimits.files)throw new Error('Límite de 2500 archivos; configura exclusiones.');
 const paths=new Set<string>();let total=0;
 for(const f of files){const p=f.path.toLowerCase();if(paths.has(p))throw new Error(`Ruta duplicada: ${f.path}`);paths.add(p);total+=f.size;if(f.size>workspaceLimits.fileBytes||total>workspaceLimits.totalBytes)throw new Error('Inventario supera el límite de 50 MiB por archivo o 200 MiB en total.');}
 if(new TextEncoder().encode(JSON.stringify(files)).length>workspaceLimits.metadataBytes)throw new Error('Inventario demasiado grande para el almacenamiento actual.');
}
