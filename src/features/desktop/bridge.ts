export interface DesktopStatus {ready:boolean;port:number;warnings:string[];transport?:'ipc'}
export interface DesktopRequest {method:'GET'|'POST';route:string;body?:string}
export interface PreviewRect {x:number;y:number;width:number;height:number}
export interface EnvironmentReport {tools:{name:string;state:'available'|'missing'|'unknown';version:string|null}[];checkedAt:string;project:null|{type:string;manifest:string;manifestHash:string|null;technologies:string[];manager:string|null;lockfiles:string[];scripts:string[];dependencies:{total:number;present:number;missing:string[];unknown:number;limited:boolean};authorizedLaunch:boolean;status:string;message:string}}
interface DesktopBridge {projectDeletionReady():Promise<void>;deleteProjectSource(id:string):Promise<{deleted:boolean;warning?:string}>;pickProject():Promise<{id:string;name:string;path:string}|null>;projectPath(rootId:string,action:'read'|'folder'|'terminal'|'copy'):Promise<string>;environment(rootId?:string):Promise<EnvironmentReport>;pickZip():Promise<{name:string;lastModified:number;bytes:ArrayBuffer}|null>;previewOpen(input:{id:string;url:string;rect:PreviewRect;parallel?:boolean}):Promise<{id:string}>;previewResize(id:string,rect:PreviewRect):Promise<void>;previewCapture(id:string):Promise<ArrayBuffer>;previewReload(id:string):Promise<void>;previewClose(id:string):Promise<void>;status():Promise<DesktopStatus>;request(input:DesktopRequest):Promise<{status:number;headers:[string,string][];bytes:ArrayBuffer}>}
export function desktopBridge():DesktopBridge|undefined{return typeof window==='undefined'?undefined:(window as Window & {glassDesktop?:DesktopBridge}).glassDesktop;}
export async function nativeResponse(route:string,init?:RequestInit){
 const bridge=desktopBridge();if(!bridge)throw Error('Motor de escritorio no disponible.');
 const method=init?.method==='POST'?'POST':'GET';const body=typeof init?.body==='string'?init.body:undefined;
 const result=await bridge.request({method,route,...(body===undefined?{}:{body})});
 return new Response(result.bytes,{status:result.status,headers:result.headers});
}

export async function pickDesktopZip(){const bridge=desktopBridge();if(!bridge)throw Error('Selector nativo no disponible.');const result=await bridge.pickZip();return result?new File([result.bytes],result.name,{type:'application/zip',lastModified:result.lastModified}):null;}
