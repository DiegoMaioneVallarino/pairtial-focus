import {app,BrowserWindow,protocol,ipcMain,dialog,Menu,shell,session,clipboard} from 'electron';
import path from 'node:path';
import {spawn} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import {access} from 'node:fs/promises';
import {mkdirSync} from 'node:fs';
import {readSelectedZip} from './native-files.mjs';
import {createPreviewController} from './preview.mjs';
import {startEngine,loadConfig} from './engine.mjs';
import {APP_URL,isStudioURL,serveAsset,canOpenPreview} from './assets.mjs';
const here=path.dirname(fileURLToPath(import.meta.url)),root=path.dirname(here),dist=path.join(root,'dist');
app.setName('Pairtial Glass');
// Stable profile, independent of folder name and ephemeral engine port.
const profile=path.join(app.getPath('appData'),'Pairtial Glass');mkdirSync(profile,{recursive:true});app.setPath('userData',profile);
protocol.registerSchemesAsPrivileged([{scheme:'glass',privileges:{standard:true,secure:true,supportFetchAPI:true,codeCache:true}}]);
let win,engine,engineError='',quitting=false,quitNotice=false;
const preview=createPreviewController(()=>win);
let starting;
async function ensureEngine(){if(engine)return engine;if(!starting)starting=(async()=>{try{engine=await startEngine(root,{config:await loadConfig(path.join(root,'glass-desktop.local.json'))});engineError='';return engine;}catch(e){engineError=e.message;return undefined;}finally{starting=undefined;}})();return starting;}
const lock=app.requestSingleInstanceLock();
if(!lock){app.quit();}else{
 app.on('second-instance',()=>{if(win){if(win.isMinimized())win.restore();win.focus();}});
 app.whenReady().then(async()=>{
  try{await access(path.join(dist,'index.html'));}catch{dialog.showErrorBox('Pairtial Glass','Falta la compilación de la interfaz. Ejecuta npm run build desde la carpeta del proyecto.');app.quit();return;}
  await ensureEngine();
  protocol.handle('glass',request=>serveAsset(dist,request));
  session.defaultSession.setPermissionRequestHandler((_wc,_permission,callback)=>callback(false));
  session.defaultSession.setPermissionCheckHandler(()=>false);
  const checkSender=event=>{if(!win||event.sender!==win.webContents||event.senderFrame!==win.webContents.mainFrame||!isStudioURL(event.senderFrame.url))throw Error('Origen de escritorio no autorizado.');};
  ipcMain.handle('glass:status',async event=>{checkSender(event);await ensureEngine();return engine?.status()??{ready:false,port:0,warnings:[engineError||'Motor no disponible.']};});
  ipcMain.handle('glass:environment',async(event,rootId)=>{checkSender(event);const active=await ensureEngine();if(!active)throw Error(engineError||'Motor no disponible.');return active.environment(rootId);});
  ipcMain.handle('glass:agent',(event,input)=>{checkSender(event);if(!engine)throw Error(engineError||'Motor no disponible.');return engine.request(input);});
  ipcMain.handle('glass:project-path',async(event,rootId,action)=>{checkSender(event);if(!engine)throw Error('Motor no disponible.');const cwd=await engine.projectPath(rootId);if(action==='read')return cwd;if(action==='copy'){clipboard.writeText(cwd);return cwd;}if(action==='folder'){const error=await shell.openPath(cwd);if(error)throw Error(error);return cwd;}if(action==='terminal'&&process.platform==='win32'){const cmd=path.join(process.env.SystemRoot??'C:\\Windows','System32','cmd.exe');await new Promise((resolve,reject)=>{const child=spawn(cmd,['/d','/k'],{cwd,detached:true,stdio:'ignore',windowsHide:false,shell:false});child.once('error',reject);child.once('spawn',()=>{child.unref();resolve();});});return cwd;}throw Error('Acción no disponible.');});
  let picking=false;
  ipcMain.handle('glass:project-deletion-ready',event=>{checkSender(event);if(engine?.busy())throw Error('Detén la ejecución y espera a que terminen las operaciones.');});
  ipcMain.handle('glass:delete-project-source',async(event,id)=>{checkSender(event);if(!engine||typeof id!=='string')throw Error('Proyecto no autorizado.');return engine.deleteProjectSource(id,{confirm:async(folder,hasGit,dirty)=>{const result=await dialog.showMessageBox(win,{type:'warning',buttons:['Cancelar',dirty?'Eliminar con cambios pendientes':'Enviar a la papelera'],defaultId:0,cancelId:0,noLink:true,message:dirty?'¿Eliminar el proyecto con cambios Git pendientes?':'¿Eliminar la carpeta del proyecto?',detail:folder+'\n\n'+(dirty?'Hay cambios sin guardar en Git. Se enviará la carpeta completa a la papelera, incluidos esos cambios. No se hará commit ni push.\n\n':'')+(hasGit?'Los commits locales pueden no estar publicados. ':'')+'No se elimina el remoto de GitHub. No se puede garantizar la recuperación desde la papelera.'});checkSender(event);return result.response===1;},trash:folder=>shell.trashItem(folder)});});
  ipcMain.handle('glass:pick-project',async event=>{checkSender(event);if(picking)throw Error('Ya hay un selector abierto.');picking=true;try{const active=await ensureEngine();if(!active)throw Error(engineError||'Motor no disponible.');const result=await dialog.showOpenDialog(win,{title:'Autorizar carpeta de proyecto local (sin copiar archivos)',properties:['openDirectory']});if(result.canceled||result.filePaths.length!==1)return null;checkSender(event);return await active.adoptLocalProject(result.filePaths[0]);}finally{picking=false;}});
  ipcMain.handle('glass:pick-zip',async event=>{checkSender(event);if(picking)throw Error('Ya hay un selector abierto.');picking=true;try{const result=await dialog.showOpenDialog(win,{title:'Elegir build ZIP',properties:['openFile'],filters:[{name:'Archivo ZIP',extensions:['zip']}]});if(result.canceled||result.filePaths.length!==1)return null;checkSender(event);return await readSelectedZip(result.filePaths[0]);}finally{picking=false;}});
  ipcMain.handle('glass:preview-open',(event,input)=>{checkSender(event);return preview.open(input);});
  ipcMain.handle('glass:preview-resize',(event,id,rect)=>{checkSender(event);preview.resize(id,rect);});
  ipcMain.handle('glass:preview-capture',(event,id)=>{checkSender(event);return preview.capture(id);});
  ipcMain.handle('glass:preview-reload',(event,id)=>{checkSender(event);preview.reload(id);});
  ipcMain.handle('glass:preview-close',(event,id)=>{checkSender(event);if(typeof id==='string')preview.close(id);});
  Menu.setApplicationMenu(Menu.buildFromTemplate([{label:'Glass',submenu:[{label:'Inicio',click:()=>{if(!engine?.busy()){preview.close();void win?.loadURL(APP_URL);}}},{label:'Transferir datos',click:()=>{if(!engine?.busy()){preview.close();void win?.loadURL(APP_URL+'profile-transfer');}}},{type:'separator'},{role:'quit',label:'Salir'}]},{label:'Vista',submenu:[{label:'Recargar',accelerator:'CmdOrCtrl+R',click:()=>{if(!engine?.busy()){preview.close();win?.webContents.reload();}}},{role:'togglefullscreen',label:'Pantalla completa'},{role:'resetZoom'},{role:'zoomIn'},{role:'zoomOut'}]}]));
  const openWindow=()=>{
   win=new BrowserWindow({title:'Pairtial Glass: Lucid Build',width:1440,height:900,minWidth:940,minHeight:640,backgroundColor:'#f0edf7',show:false,webPreferences:{preload:path.join(here,'preload.cjs'),contextIsolation:true,sandbox:true,nodeIntegration:false,webSecurity:true,webviewTag:false,spellcheck:false}});
   win.webContents.on('will-navigate',(event,url)=>{if(!isStudioURL(url))event.preventDefault();});
   win.webContents.on('will-redirect',(event,url)=>{if(!isStudioURL(url))event.preventDefault();});
   win.webContents.on('will-attach-webview',event=>event.preventDefault());
   win.webContents.setWindowOpenHandler(({url})=>{if(canOpenPreview(url))void shell.openExternal(url).catch(()=>{});return {action:'deny'};});
   win.on('close',event=>{if(!quitting&&engine?.busy()){event.preventDefault();if(!quitNotice){quitNotice=true;void dialog.showMessageBox(win,{type:'info',message:'Hay una operación en curso.',detail:'Deja que termine antes de cerrar Glass, para preservar tus archivos.'}).finally(()=>{quitNotice=false;});}}});
   win.webContents.on('did-start-navigation',(event,url,isInPlace,isMainFrame)=>{const details=typeof url==='object'?url:event;if((details.isMainFrame??isMainFrame)&&!(details.isSameDocument??isInPlace))preview.close();});
   win.webContents.on('render-process-gone',()=>preview.close());
   win.on('closed',()=>{preview.close();win=undefined;});win.once('ready-to-show',()=>win?.show());void win.loadURL(APP_URL);
  };
  openWindow();app.on('activate',()=>{if(!win&&!quitting)openWindow();});
 }).catch(e=>{dialog.showErrorBox('Pairtial Glass',e.message);app.quit();});
 app.on('window-all-closed',()=>app.quit());
 app.on('before-quit',event=>{if(quitting||!engine)return;event.preventDefault();if(engine.busy()){if(win&&!quitNotice){quitNotice=true;void dialog.showMessageBox(win,{type:'info',message:'Glass está trabajando. Termina la operación antes de salir.'}).finally(()=>{quitNotice=false;});}return;}quitting=true;preview.close();void engine.close().catch(e=>console.error('Cierre del motor:',e.message)).finally(()=>app.quit());});
}
