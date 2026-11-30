import path from 'node:path';
import {realpath,lstat,readFile} from 'node:fs/promises';
export const APP_URL='glass://studio/';
export const isStudioURL=value=>{try{const u=new URL(value);return u.protocol==='glass:'&&u.hostname==='studio'&&!u.port&&!u.username&&!u.password;}catch{return false;}};
export const csp="default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; font-src 'self' data:; connect-src 'self'; media-src 'self' blob: data:; object-src 'none'; frame-src 'none'; base-uri 'none'; form-action 'none'";
const types={'.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8','.css':'text/css; charset=utf-8','.json':'application/json','.svg':'image/svg+xml','.png':'image/png','.jpg':'image/jpeg','.jpeg':'image/jpeg','.webp':'image/webp','.ico':'image/x-icon','.woff2':'font/woff2','.woff':'font/woff','.ttf':'font/ttf','.wasm':'application/wasm'};
const same=(a,b)=>process.platform==='win32'?a.toLowerCase()===b.toLowerCase():a===b;
export async function serveAsset(dist,request){
 const headers={'Content-Security-Policy':csp,'X-Content-Type-Options':'nosniff','Cache-Control':'no-store'};
 if(!isStudioURL(request.url)||request.method!=='GET')return new Response('No autorizado',{status:403,headers});
 try{
  const pathname=decodeURIComponent(new URL(request.url).pathname);
  if(/[\\\u0000-\u001f:]/.test(pathname)||pathname.split('/').some(p=>p==='..'||p==='.'||p.startsWith('.')))return new Response('Ruta inválida',{status:400,headers});
  // BrowserRouter routes are extensionless, but only files under dist may be served.
  const rel=pathname==='/'||!path.posix.extname(pathname)&&!pathname.startsWith('/assets/')?'index.html':pathname.slice(1);
  const base=await realpath(dist),target=path.resolve(base,rel);const relative=path.relative(base,target);
  if(!relative||relative==='..'||relative.startsWith('..'+path.sep)||path.isAbsolute(relative)||!same(await realpath(target),target)||!(await lstat(target)).isFile())return new Response('No encontrado',{status:404,headers});
  const type=types[path.extname(target).toLowerCase()];if(!type)return new Response('No encontrado',{status:404,headers});
  return new Response(await readFile(target),{headers:{...headers,'Content-Type':type}});
 }catch{return new Response('No encontrado',{status:404,headers});}
}
export function canOpenPreview(value){try{const u=new URL(value);return ['http:','https:'].includes(u.protocol)&&['localhost','127.0.0.1','[::1]'].includes(u.hostname)&&!u.username&&!u.password&&!!u.port;}catch{return false;}}
