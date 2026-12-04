import {WebContentsView,session} from 'electron';
import {randomUUID} from 'node:crypto';
import {previewOrigin,allowedPreviewRequest,previewBounds,validPreviewId} from './preview-policy.mjs';
const maxCapture=10*1024*1024;
// At most two isolated surfaces. Ordinary preview retains its exclusive behavior.
export function createPreviewController(getWindow){
 const views=new Map();
 function close(id){if(id===undefined){for(const key of [...views.keys()])close(key);return;}const current=views.get(id);if(!current)return;const {view,win}=current;views.delete(id);try{win.contentView.removeChildView(view);}catch{/* window destroyed */}if(!view.webContents.isDestroyed())view.webContents.close();}
 function target(id){const current=views.get(id);if(!validPreviewId(id)||!current||current.view.webContents.isDestroyed())throw Error('Vista de prueba cerrada.');return current;}
 return {
  async open({id,url,rect,parallel=false}){if(!validPreviewId(id))throw Error('Identificador de vista inválido.');const origin=previewOrigin(url),win=getWindow();if(!win||win.isDestroyed())throw Error('Ventana de Glass no disponible.');const bounds=previewBounds(rect,win.getContentBounds(),win.webContents.getZoomFactor());if(!bounds.width||!bounds.height)throw Error('La vista no es visible.');if(views.has(id))throw Error('Vista duplicada.');if(!parallel)close();else if(views.size>=2||[...views.values()].some(v=>!v.parallel||v.origin===origin))throw Error('No se pueden abrir más vistas o repetir servidor.');
   const isolated=session.fromPartition('glass-preview-'+randomUUID());isolated.setPermissionRequestHandler((_wc,_permission,cb)=>cb(false));isolated.setPermissionCheckHandler(()=>false);isolated.on('will-download',event=>event.preventDefault());isolated.webRequest.onBeforeRequest((details,callback)=>callback({cancel:!allowedPreviewRequest(details.url,origin)}));
   const view=new WebContentsView({webPreferences:{session:isolated,contextIsolation:true,sandbox:true,nodeIntegration:false,webSecurity:true,webviewTag:false,spellcheck:false}});const wc=view.webContents;views.set(id,{id,view,win,origin,visible:true,parallel});
   wc.setWindowOpenHandler(()=>({action:'deny'}));wc.on('will-attach-webview',event=>event.preventDefault());const guard=(event,next)=>{const url=typeof next==='string'?next:next?.url??event.url;if(typeof url!=='string'||!allowedPreviewRequest(url,origin)||!['http:','https:'].includes(new URL(url).protocol))event.preventDefault();};wc.on('will-navigate',guard);wc.on('will-redirect',guard);wc.once('render-process-gone',()=>close(id));
   win.contentView.addChildView(view);view.setBounds(bounds);
   let timeout;try{await Promise.race([wc.loadURL(url),new Promise((_,reject)=>{timeout=setTimeout(()=>reject(Error('Tiempo de conexión agotado (20 s).')),20000);})]);target(id);return {id};}catch(e){close(id);throw Error('No se pudo abrir la aplicación local: '+e.message);}finally{clearTimeout(timeout);}
  },
  resize(id,rect){const active=target(id),{view,win}=active;const bounds=previewBounds(rect,win.getContentBounds(),win.webContents.getZoomFactor());active.visible=!!bounds.width&&!!bounds.height;view.setVisible(active.visible);view.setBounds(bounds);},
  async capture(id){const {view,visible}=target(id);if(!visible)throw Error('La vista no está visible.');const image=await view.webContents.capturePage();target(id);if(image.isEmpty())throw Error('No se pudo capturar la vista.');const png=image.toPNG();if(png.length>maxCapture)throw Error('Captura superior a 10 MiB. Reduce el tamaño de la vista.');return png.buffer.slice(png.byteOffset,png.byteOffset+png.byteLength);},
  reload(id){target(id).view.webContents.reload();},close
 };
}
