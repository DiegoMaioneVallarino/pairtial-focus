import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import {desktopBridge} from './features/desktop/bridge';
import {hasProfile,pendingKey} from './features/desktop/profile-transfer';
import './index.css';
import './features/desktop/desktop.css';

const root=createRoot(document.getElementById('root')!);
async function boot(){
 const desktop=desktopBridge();
 const firstRun=!!desktop&&!hasProfile()&&localStorage.getItem('pairtial-desktop-welcomed')!=='1';
 if(location.pathname==='/profile-transfer'||firstRun||desktop&&localStorage.getItem(pendingKey)==='1'){
  const {ProfileTransfer}=await import('./features/desktop/ProfileTransfer');root.render(<StrictMode><ProfileTransfer firstRun={firstRun}/></StrictMode>);return;
 }
 const warnings:string[]=[];
 if(desktop){try{const status=await desktop.status();warnings.push(...status.warnings);const {connectDesktopAgent}=await import('./features/development/local-agent');if(status.ready)await connectDesktopAgent();else if(!warnings.length)warnings.push('Motor no disponible.');}catch(e){warnings.push(e instanceof Error?e.message:String(e));}}
 // Load Zustand stores only after any requested transfer, and after automatic connection.
 const {default:App}=await import('./app/App');
 root.render(<StrictMode><App/>{warnings.length>0&&<details className="glass-desktop-warning"><summary>Entorno local · {warnings.length} aviso(s)</summary>{warnings.map((w,i)=><p key={i}>{w}</p>)}</details>}</StrictMode>);
}
void boot().catch(e=>root.render(<main className="glass-transfer"><section><h1>No se pudo abrir Glass</h1><p role="alert">{e instanceof Error?e.message:String(e)}</p><button onClick={()=>location.reload()}>Reintentar</button></section></main>));
