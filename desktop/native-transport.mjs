// In-process adapter for the shared agent handler. No listener or socket is created.
import {Readable} from 'node:stream';
import {EventEmitter} from 'node:events';
export async function dispatchNative(handler,{method,route,body},token,limit){
 const payload=body===undefined?undefined:Buffer.from(body);
 const req=Readable.from(payload?[payload]:[]);
 Object.assign(req,{method,url:route,headers:{host:'127.0.0.1:0',authorization:`Bearer ${token}`,...(payload?{'content-type':'application/json','content-length':String(payload.length)}:{})}});
 const res=new EventEmitter();const headers=new Map();let status=200,buffer,ended=false;
 Object.assign(res,{headersSent:false,destroyed:false,
  setHeader(name,value){headers.set(name.toLowerCase(),String(value));},
  writeHead(code,values={}){status=code;for(const [k,v] of Object.entries(values))this.setHeader(k,v);this.headersSent=true;return this;},
  end(value){if(ended)return;ended=true;buffer=Buffer.isBuffer(value)?value:Buffer.from(value??'');this.headersSent=true;this.emit('finish');},
  destroy(){this.destroyed=true;this.emit('close');}
 });
 await handler(req,res);
 if(!ended||res.destroyed)throw Error('Respuesta incompleta del motor.');
 if(buffer.length>limit)throw Error('Respuesta del motor demasiado grande.');
 return {status,headers:[...headers].filter(([name])=>['content-type','content-length','x-file-mtime'].includes(name)),bytes:buffer.buffer.slice(buffer.byteOffset,buffer.byteOffset+buffer.byteLength)};
}
