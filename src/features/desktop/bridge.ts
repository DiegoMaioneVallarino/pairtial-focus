export interface DesktopStatus {ready:boolean;port:number;warnings:string[]}
export interface DesktopRequest {method:'GET'|'POST';route:string;body?:string}
interface DesktopBridge {status():Promise<DesktopStatus>;request(input:DesktopRequest):Promise<{status:number;headers:[string,string][];bytes:ArrayBuffer}>}
export function desktopBridge():DesktopBridge|undefined{return typeof window==='undefined'?undefined:(window as Window & {glassDesktop?:DesktopBridge}).glassDesktop;}
export async function nativeResponse(route:string,init?:RequestInit){
 const bridge=desktopBridge();if(!bridge)throw Error('Motor de escritorio no disponible.');
 const method=init?.method==='POST'?'POST':'GET';const body=typeof init?.body==='string'?init.body:undefined;
 const result=await bridge.request({method,route,...(body===undefined?{}:{body})});
 return new Response(result.bytes,{status:result.status,headers:result.headers});
}
