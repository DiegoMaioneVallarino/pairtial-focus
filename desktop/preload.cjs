const {contextBridge,ipcRenderer}=require('electron');
// No generic IPC, filesystem, command or token exposed to the renderer.
contextBridge.exposeInMainWorld('glassDesktop',Object.freeze({
 status:()=>ipcRenderer.invoke('glass:status'),
 request:(input)=>ipcRenderer.invoke('glass:agent',input)
}));
