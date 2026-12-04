const {contextBridge,ipcRenderer}=require('electron');
// No generic IPC, filesystem, command or token exposed to the renderer.
contextBridge.exposeInMainWorld('glassDesktop',Object.freeze({
 projectDeletionReady:()=>ipcRenderer.invoke('glass:project-deletion-ready'),
 deleteProjectSource:id=>ipcRenderer.invoke('glass:delete-project-source',id),
 projectPath:(rootId,action)=>ipcRenderer.invoke('glass:project-path',rootId,action),
 environment:rootId=>ipcRenderer.invoke('glass:environment',rootId),
 status:()=>ipcRenderer.invoke('glass:status'),
 request:(input)=>ipcRenderer.invoke('glass:agent',input),
 pickProject:()=>ipcRenderer.invoke('glass:pick-project'),
 pickZip:()=>ipcRenderer.invoke('glass:pick-zip'),
 previewOpen:input=>ipcRenderer.invoke('glass:preview-open',input),
 previewResize:(id,rect)=>ipcRenderer.invoke('glass:preview-resize',id,rect),
 previewCapture:id=>ipcRenderer.invoke('glass:preview-capture',id),
 previewReload:id=>ipcRenderer.invoke('glass:preview-reload',id),
 previewClose:id=>ipcRenderer.invoke('glass:preview-close',id)
}));
