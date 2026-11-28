import { safePath, type FileRecord } from './archive';
import { excludedPath, defaultExclusions } from './workspace-policy';
/** Never interpret executable content; all paths are relative to the project root. */
export function deliveryPath(path:string):string {
 safePath(path);
 if(path.length>1024||path.split('/').some(p=>p.length>255||/[<>"|?*]/.test(p)||/[. ]$/.test(p)||/^(con|prn|aux|nul|com[1-9¹²³]|lpt[1-9¹²³])(?:\.|$)/i.test(p)))throw new Error(`Ruta incompatible con Windows: ${path}`);
 return path;
}
/** Reject file/directory collisions, including on case-insensitive workspaces. */
export function validateDeliveryPaths(files:readonly FileRecord[],baseline:readonly FileRecord[]=[]){
 const seen=new Map<string,string>();
 const directories=new Map<string,string>();
 for(const f of [...baseline,...files]){
  const path=deliveryPath(f.path), key=path.toLowerCase(), other=seen.get(key);
  if(other&&other!==path)throw new Error(`Colisión de mayúsculas: ${other} / ${path}`);
  if(directories.has(key))throw new Error(`Conflicto archivo/carpeta: ${path}`);
  seen.set(key,path);
  const parts=path.split('/');for(let i=1;i<parts.length;i++){const dir=parts.slice(0,i).join('/'),dk=dir.toLowerCase();if(seen.has(dk))throw new Error(`Conflicto archivo/carpeta: ${dir}`);const old=directories.get(dk);if(old&&old!==dir)throw new Error(`Colisión de mayúsculas: ${old} / ${dir}`);directories.set(dk,dir);}
 }
}

export interface PathMapping { prefix:string; strip:number }
export interface MappingSuggestion extends PathMapping { matches:number; admitted:number; added:number; reason:string }
export function normalizeMapping(mapping:PathMapping):PathMapping {
 const prefix=mapping.prefix.trim().replace(/\/$/,'');
 if(prefix)deliveryPath(prefix);
 if(!Number.isInteger(mapping.strip)||mapping.strip<0||mapping.strip>16)throw new Error('Nivel de envoltura no válido.');
 return {prefix,strip:mapping.strip};
}
export function mapDeliveryPath(raw:string,mapping:PathMapping):string {
 const path=deliveryPath(raw), {prefix,strip}=normalizeMapping(mapping), parts=path.split('/');
 if(parts.length<=strip)throw new Error(`No se puede retirar ${strip} carpetas de ${path}.`);
 return deliveryPath([prefix,...parts.slice(strip)].filter(Boolean).join('/'));
}
/** Only shared leading directory segments can be removed. Never flatten different branches. */
export function commonWrapperDepth(paths:readonly string[]):number {
 if(!paths.length)return 0;
 const first=deliveryPath(paths[0]).split('/').slice(0,-1);let depth=Math.min(first.length,16);
 for(const path of paths){const parts=deliveryPath(path).split('/');depth=Math.min(depth,parts.length-1);let i=0;while(i<depth&&parts[i]===first[i])i++;depth=i;}
 return depth;
}
export function validateWrapper(paths:readonly string[],mapping:PathMapping){
 if(mapping.strip>commonWrapperDepth(paths))throw new Error('Solo puedes retirar carpetas envolventes comunes a toda la entrega.');
}
/** Rank structural matches, not guesses about semantic identity. Never auto-select. */
export function suggestMappings(raw:readonly string[],baseline:readonly FileRecord[],folderName:string|undefined,full:boolean,rules:readonly string[]=defaultExclusions):MappingSuggestion[]{
 const paths=raw.filter(p=>!excludedPath(p,rules));if(!paths.length||paths.length>2500)return []; // large packages remain manually mappable
 const depth=commonWrapperDepth(paths), base=new Set(baseline.map(f=>f.path));
 const candidates:MappingSuggestion[]=[];
 for(let strip=0;strip<=depth;strip++){
  const prefixes=new Map<string,number>([['',0]]);
  const countPrefix=(p:string)=>{if(p&&!full)prefixes.set(p,(prefixes.get(p)??0)+1);};
  if(folderName&&!full){try{deliveryPath(folderName);if(!folderName.includes('/'))countPrefix(folderName);}catch{/* not a valid destination */}}
  for(const rawPath of paths.slice(0,80)){
   const relative=rawPath.split('/').slice(strip).join('/');
   for(const f of baseline){if(f.path.endsWith('/'+relative))countPrefix(f.path.slice(0,-relative.length-1));}
  }
  for(const [prefix] of [...prefixes].sort((a,b)=>b[1]-a[1]).slice(0,12)){
   try{
    const sample=paths.slice(0,80);
    const mapped=sample.map(p=>mapDeliveryPath(p,{prefix,strip})).filter(p=>!excludedPath(p,rules));
    if(!mapped.length)continue;
    const unique=new Set(mapped.map(p=>p.toLowerCase()));if(unique.size!==mapped.length)continue;
    const matches=mapped.filter(p=>base.has(p)).length;
    if(!matches&&!(strip===0&&!prefix)&&!(folderName===prefix&&strip===0)&&!(strip>0&&!prefix&&/^(src|docs|tests|app|lib|packages|public)$/i.test(mapped[0].split('/')[0])))continue;
    candidates.push({prefix,strip,matches,admitted:mapped.length,added:mapped.length-matches,reason:''});
   }catch{/* invalid proposal */}
  }
 }
 const ranked=candidates.sort((a,b)=>b.matches-a.matches||b.admitted-a.admitted||a.strip-b.strip||a.prefix.length-b.prefix.length);
 const result:MappingSuggestion[]=[];
 for(const m of ranked.slice(0,24)){try{const mapped=paths.map(p=>mapDeliveryPath(p,m)).filter(p=>!excludedPath(p,rules)).map(path=>({path,size:0,sha256:''}));if(!mapped.length||new Set(mapped.map(f=>f.path.toLowerCase())).size!==mapped.length)continue;validateDeliveryPaths(mapped,baseline);const matches=mapped.filter(f=>base.has(f.path)).length;result.push({...m,matches,admitted:mapped.length,added:mapped.length-matches,reason:matches?`${matches} rutas coinciden con el inventario`:m.strip?'Posible envoltura de entrega':m.prefix?'Conservar nombre de la carpeta elegida':'Conservar estructura original'});}catch{/* conflicting proposal */}}
 return result.sort((a,b)=>b.matches-a.matches||b.admitted-a.admitted||a.strip-b.strip||a.prefix.length-b.prefix.length).slice(0,6);
}
