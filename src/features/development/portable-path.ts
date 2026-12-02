/** Conservative, shared Windows-compatible relative path policy. */
export function validatePortablePath(path:string){
 if(!path||path.length>1024||path.split('/').length>65||/[\\:\x00-\x1f<>"|?*]/.test(path)||path.split('/').some(p=>!p||p==='.'||p==='..'||p.length>255||/[. ]$/.test(p)||/^(con|prn|aux|nul|com[1-9¹²³]|lpt[1-9¹²³])(?: *\.|$)/i.test(p)))throw Error(`Ruta incompatible con Windows: ${path}`);
 return path;
}
export function validatePortableInventory(paths:readonly string[]){
 const files=new Set<string>(),dirs=new Map<string,string>();
 for(const path of paths){validatePortablePath(path);const key=path.toLowerCase();if(files.has(key))throw Error(`Ruta duplicada: ${path}`);if(dirs.has(key))throw Error(`Conflicto archivo/carpeta: ${path}`);files.add(key);const segments=path.split('/');for(let i=1;i<segments.length;i++){const dir=segments.slice(0,i).join('/'),k=dir.toLowerCase();if(files.has(k))throw Error(`Conflicto archivo/carpeta: ${dir}`);if(dirs.has(k)&&dirs.get(k)!==dir)throw Error(`Colisión de mayúsculas: ${dir}`);dirs.set(k,dir);}}
}
