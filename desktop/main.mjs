import {app,BrowserWindow,protocol,ipcMain,dialog,Menu,shell,session} from 'electron';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {access} from 'node:fs/promises';
import {mkdirSync} from 'node:fs';
import {startEngine,loadConfig} from './engine.mjs';
import {APP_URL,isStudioURL,serveAsset,canOpenPreview} from './assets.mjs';
const here=path.dirname(fileURLToPath(import.meta.url)),root=path.dirname(here),dist=path.join(root,'dist');
app.setName('Pairtial Glass');
// Stable profile, independent of folder name and ephemeral engine port.
const profile=path.join(app.getPath('appData'),'Pairtial Glass');mkdirSync(profile,{recursive:true});app.setPath('userData',profile);
protocol.registerSchemesAsPrivileged([{scheme:'glass',privileges:{standard:true,secure:true,supportFetchAPI:true,codeCache:true}}]);
let win,engine,engineError='',quitting=false,quitNotice=false;
const lock=app.requestSingleInstanceLock();
if(!lock){app.quit();}else{
 app.on('second-instance',()=>{if(win){if(win.isMinimized())win.restore();win.focus();}});
 app.whenReady().then(async()=>{
  try{await access(path.join(dist,'index.html'));}catch{dialog.showErrorBox('Pairtial Glass','Falta la compilación de la interfaz. Ejecuta npm run build desde la carpeta del proyecto.');app.quit();return;}
  try{engine=await startEngine(root,{config:await loadConfig(path.join(root,'glass-desktop.local.json'))});}catch(e){engineError=e.message;}
  protocol.handle('glass',request=>serveAsset(dist,request));
  session.defaultSession.setPermissionRequestHandler((_wc,_permission,callback)=>callback(false));
  session.defaultSession.setPermissionCheckHandler(()=>false);
  const checkSender=event=>{if(!win||event.sender!==win.webContents||event.senderFrame!==win.webContents.mainFrame||!isStudioURL(event.senderFrame.url))throw Error('Origen de escritorio no autorizado.');};
  ipcMain.handle('glass:status',event=>{checkSender(event);return engine?.status()??{ready:false,port:0,warnings:[engineError||'Motor no disponible.']};});
  ipcMain.handle('glass:agent',(event,input)=>{checkSender(event);if(!engine)throw Error(engineError||'Motor no disponible.');return engine.request(input);});
  Menu.setApplicationMenu(Menu.buildFromTemplate([{label:'Glass',submenu:[{label:'Inicio',click:()=>{if(!engine?.busy())void win?.loadURL(APP_URL);}},{label:'Transferir datos',click:()=>{if(!engine?.busy())void win?.loadURL(APP_URL+'profile-transfer');}},{type:'separator'},{role:'quit',label:'Salir'}]},{label:'Vista',submenu:[{label:'Recargar',accelerator:'CmdOrCtrl+R',click:()=>{if(!engine?.busy())win?.webContents.reload();}},{role:'togglefullscreen',label:'Pantalla completa'},{role:'resetZoom'},{role:'zoomIn'},{role:'zoomOut'}]}]));
  const openWindow=()=>{
   win=new BrowserWindow({title:'Pairtial Glass: Lucid Build',width:1440,height:900,minWidth:940,minHeight:640,backgroundColor:'#f0edf7',show:false,webPreferences:{preload:path.join(here,'preload.cjs'),contextIsolation:true,sandbox:true,nodeIntegration:false,webSecurity:true,webviewTag:false,spellcheck:false}});
   win.webContents.on('will-navigate',(event,url)=>{if(!isStudioURL(url))event.preventDefault();});
   win.webContents.on('will-redirect',(event,url)=>{if(!isStudioURL(url))event.preventDefault();});
   win.webContents.on('will-attach-webview',event=>event.preventDefault());
   win.webContents.setWindowOpenHandler(({url})=>{if(canOpenPreview(url))void shell.openExternal(url).catch(()=>{});return {action:'deny'};});
   win.on('close',event=>{if(!quitting&&engine?.busy()){event.preventDefault();if(!quitNotice){quitNotice=true;void dialog.showMessageBox(win,{type:'info',message:'Hay una operación en curso.',detail:'Deja que termine antes de cerrar Glass, para preservar tus archivos.'}).finally(()=>{quitNotice=false;});}}});
   win.on('closed',()=>{win=undefined;});win.once('ready-to-show',()=>win?.show());void win.loadURL(APP_URL);
  };
  openWindow();app.on('activate',()=>{if(!win&&!quitting)openWindow();});
 }).catch(e=>{dialog.showErrorBox('Pairtial Glass',e.message);app.quit();});
 app.on('window-all-closed',()=>app.quit());
 app.on('before-quit',event=>{if(quitting||!engine)return;event.preventDefault();if(engine.busy()){if(win&&!quitNotice){quitNotice=true;void dialog.showMessageBox(win,{type:'info',message:'Glass está trabajando. Termina la operación antes de salir.'}).finally(()=>{quitNotice=false;});}return;}quitting=true;void engine.close().catch(e=>console.error('Cierre del motor:',e.message)).finally(()=>app.quit());});
}
