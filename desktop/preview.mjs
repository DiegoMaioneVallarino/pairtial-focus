import {WebContentsView,session} from 'electron';
import {randomUUID} from 'node:crypto';
import {previewOrigin,allowedPreviewRequest,previewBounds,validPreviewId} from './preview-policy.mjs';
const maxCapture=10*1024*1024;
// One temporary, unprivileged browser surface; never shares the studio session/preload.
export function createPreviewController(getWindow){
 let current;
 function close(id){if(!current||id!==undefined&&current.id!==id)return;const {view,win}=current;current=undefined;try{win.contentView.removeChildView(view);}catch{/* window destroyed */}if(!view.webContents.isDestroyed())view.webContents.close();}
 function target(id){if(!validPreviewId(id)||!current||current.id!==id||current.view.webContents.isDestroyed())throw Error('Vista de prueba cerrada.');return current;}
 return {
  async open({id,url,rect}){if(!validPreviewId(id))throw Error('Identificador de vista inválido.');const origin=previewOrigin(url),win=getWindow();if(!win||win.isDestroyed())throw Error('Ventana de Glass no disponible.');const bounds=previewBounds(rect,win.getContentBounds(),win.webContents.getZoomFactor());if(!bounds.width||!bounds.height)throw Error('La vista no es visible.');close();
   const isolated=session.fromPartition('glass-preview-'+randomUUID());isolated.setPermissionRequestHandler((_wc,_permission,cb)=>cb(false));isolated.setPermissionCheckHandler(()=>false);isolated.on('will-download',event=>event.preventDefault());isolated.webRequest.onBeforeRequest((details,callback)=>callback({cancel:!allowedPreviewRequest(details.url,origin)}));
   const view=new WebContentsView({webPreferences:{session:isolated,contextIsolation:true,sandbox:true,nodeIntegration:false,webSecurity:true,webviewTag:false,spellcheck:false}});const wc=view.webContents;current={id,view,win,origin,visible:true};
   wc.setWindowOpenHandler(()=>({action:'deny'}));wc.on('will-attach-webview',event=>event.preventDefault());const guard=(event,next)=>{const url=typeof next==='string'?next:next?.url??event.url;if(typeof url!=='string'||!allowedPreviewRequest(url,origin)||!['http:','https:'].includes(new URL(url).protocol))event.preventDefault();};wc.on('will-navigate',guard);wc.on('will-redirect',guard);wc.once('render-process-gone',()=>close(id));
   win.contentView.addChildView(view);view.setBounds(bounds);
   try{await wc.loadURL(url);target(id);return {id};}catch(e){close(id);throw Error('No se pudo abrir la aplicación local: '+e.message);}
  },
  resize(id,rect){const active=target(id),{view,win}=active;const bounds=previewBounds(rect,win.getContentBounds(),win.webContents.getZoomFactor());active.visible=!!bounds.width&&!!bounds.height;view.setVisible(active.visible);view.setBounds(bounds);},
  async capture(id){const {view,visible}=target(id);if(!visible)throw Error('La vista no está visible.');const image=await view.webContents.capturePage();target(id);if(image.isEmpty())throw Error('No se pudo capturar la vista.');const png=image.toPNG();if(png.length>maxCapture)throw Error('Captura superior a 10 MiB. Reduce el tamaño de la vista.');return png.buffer.slice(png.byteOffset,png.byteOffset+png.byteLength);},
  reload(id){target(id).view.webContents.reload();},close
 };
}
