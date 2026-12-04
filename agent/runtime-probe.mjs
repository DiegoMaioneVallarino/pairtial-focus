import http from 'node:http';
import net from 'node:net';
// Only the assigned loopback endpoint is probed. No redirects, proxy, or external URLs.
export function probeHttp(port,timeoutMs=900){
 return new Promise(resolve=>{
  let done=false,connected=false;const started=Date.now();let req,timer;
  const finish=(phase,detail,statusCode)=>{if(done)return;done=true;clearTimeout(timer);req?.destroy();resolve({phase,detail,checkedAt:new Date().toISOString(),elapsedMs:Date.now()-started,...(statusCode===undefined?{}:{statusCode})});};
  if(!Number.isInteger(port)||port<1024||port>65535){finish('waiting-port','Puerto inválido');return;}
  req=http.get({hostname:'127.0.0.1',port,path:'/',agent:false,headers:{Connection:'close'}},res=>{const status=res.statusCode??0;finish(status>=200&&status<300?'http-ready':'http-error',`HTTP ${status}`,status);res.destroy();});
  req.on('socket',socket=>{socket.once('connect',()=>{connected=true;});});
  req.on('error',e=>finish(connected?'waiting-http':'waiting-port',e.code??'Error HTTP'));
  timer=setTimeout(()=>finish(connected?'waiting-http':'waiting-port','Tiempo de respuesta agotado'),timeoutMs);
 });
}
export async function reserveCheck(port){const server=net.createServer();await new Promise((resolve,reject)=>{server.once('error',reject);server.listen({port,host:'127.0.0.1',exclusive:true},()=>server.close(resolve));});}
// Native Vite is explicitly allowed to choose a free port in this small range.
export async function chooseNativePort(first=5173,last=5183){for(let port=first;port<=last;port++){try{await reserveCheck(port);return port;}catch(e){if(e.code!=='EADDRINUSE'&&e.code!=='EACCES')throw e;}}throw Error('No hay puertos disponibles para Vite (5173–5183).');}
