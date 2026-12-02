import {analyzeDelivery,type DeliverySource} from './delivery-import';
import {zipChangeSummary,zipIntention} from './zip-development';
import {chainVersionKey} from './build-chain';
import {listRecovery} from './local-agent';
import {runChainTests} from './chain-tests';
import type {RunAdapter} from './chain-runner';
import {AgentDevelopmentStudio} from './AgentDevelopmentStudio';
import {Archive,Network} from 'lucide-react';
import {validateProtocolBase,verifyProtocolPayload} from './delivery-protocol';
import {AutomaticTestExecution} from './AutomaticTestExecution';
import {TestCenter} from './TestCenter';
import {attachTestPlan} from './test-center';
import {ConflictResolver} from './ConflictResolver';
import {planResolvedApply,type ConflictReview} from './conflict-resolver';
import {isAgentHandle,agentConnection,applyAgent,listCommands,type AgentApplyFile} from './local-agent';
import {planApply,encodeApplyBlob} from './safe-apply';
import { useState, useRef } from 'react';
import { VersionHistory } from './VersionHistory';
import { VersionGraph } from './VersionGraph';
import { GitBranch, List } from 'lucide-react';
import { isPendingDelivery,deliveryIdentity,deliveryLabel,abandonDelivery } from './version-history';
import { deliveryState, resolveDelivery } from './workspace-view';
import { scanFolder } from './archive';
import { DeliveryImporter, type ImportRegistration } from './DeliveryImporter';
import { WorkspaceBindingPanel } from './WorkspaceBindingPanel';
import { SnapshotPanel } from './SnapshotPanel';
import {captureDelivery,createSnapshot,saveSnapshot,captureWorkspace,getSnapshot,readSnapshotFile,sameInventory} from './snapshot-storage';
import { WorkspaceExplorer } from './WorkspaceExplorer';
import { defaultExclusions,hasBaseline } from './workspace-policy';
import { loadRoot, ensureReadPermission, scanDirectory, pickDirectory, saveRoot, canBindDirectory } from './workspace-binding';
import type { FileRecord } from './archive';
import { useDevelopmentStore, emptyWorkspace } from './development.store';
import type { Delivery } from './development.store';
import './development.css';
import {sameZipReference} from './zip-development';
import type {WorkspaceTab} from './workspace-view';
import type {Workspace} from './development.store';
import { ContextStudio } from './ContextStudio';
import { renderContextDocument } from './context-export';
function download(name:string,content:string){const url=URL.createObjectURL(new Blob([content],{type:'text/markdown;charset=utf-8'}));const a=document.createElement('a');a.href=url;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);}
export function DevelopmentPanel({projectId,initialTab="versions",view,deliveryId,onDeliverySelect,onOpen,creativeImport=false,onImportBusy}:{projectId:string;initialTab?:"versions"|"docs"|"files";view?:"versions"|"docs"|"files"|"tests"|"develop";deliveryId?:string|null;onDeliverySelect?:(id:string)=>void;onOpen?:(tab:WorkspaceTab,delivery?:string)=>void;creativeImport?:boolean;onImportBusy?:(busy:boolean)=>void}) {
 const w=useDevelopmentStore(s=>s.projects[projectId]??emptyWorkspace); const update=useDevelopmentStore(s=>s.update);

 const [localTab,setTab]=useState<'versions'|'docs'|'files'>(initialTab); const tab=view??localTab;
 const [developMode,setDevelopMode]=useState<'zip'|'agents'>('zip');
 const [historyView,setHistoryView]=useState<'list'|'graph'>('list');
 const [error,setError]=useState(''); const [busy,setBusy]=useState(false); const [selected,setSelected]=useState(''); const [observed,setObserved]=useState<FileRecord[]|null>(null); const [observedRoot,setObservedRoot]=useState(''); const [observedOwner,setObservedOwner]=useState<string|undefined>();
 const folder=useRef<HTMLInputElement>(null); const d=resolveDelivery(w.deliveries,onDeliverySelect?deliveryId:selected);
 const chooseDelivery=(id:string)=>{setSelected(id);onDeliverySelect?.(id);setObserved(null);};
 async function run(fn:()=>Promise<void>){setBusy(true);setError('');try{await fn();}catch(e){setError(e instanceof Error?e.message:String(e));}finally{setBusy(false);}}
 const rules=w.binding?.exclusions??defaultExclusions;
 function scanResult(){setObserved(null);setObservedOwner(d?.id);if(w.binding?.mode!=='handle'){folder.current?.click();return;}void run(async()=>{const root=w.binding?.handleId?await loadRoot(w.binding.handleId):undefined;if(!root)throw new Error('Autorización de carpeta no disponible. Reconecta desde Archivos antes de verificar la identidad de la raíz.');await ensureReadPermission(root);setObserved(await scanDirectory(root,rules));setObservedRoot(root.name);});}
 function reconnect(){setObserved(null);setObservedOwner(d?.id);void run(async()=>{const binding=w.binding;if(binding?.mode!=='handle'||!binding.handleId)return;const root=await pickDirectory();const old=await loadRoot(binding.handleId);if(old&&!(await old.isSameEntry(root)))throw new Error('Selecciona la misma raíz vinculada.');if(!old&&(root.name!==binding.rootName||!window.confirm('No se conserva el identificador anterior. Confirma que esta es la misma carpeta original.')))throw new Error('Reconexión cancelada.');await ensureReadPermission(root);await saveRoot(binding.handleId,root);setObserved(await scanDirectory(root,rules));setObservedRoot(root.name);});}
 async function registerDelivery(r:ImportRegistration){
  const latest=useDevelopmentStore.getState().projects[projectId]??emptyWorkspace;
  if(!sameZipReference(r.reference,latest)||!hasBaseline(latest)||latest.referenceNeedsReview||latest.deliveries.some(isPendingDelivery))throw new Error('El contexto o referencia cambió. Revisa el proyecto y vuelve a analizar.');
  if(r.protocol){const m=r.protocol.manifest;if(r.prefix||r.strip||r.full||r.version!==m.version||r.intention!==m.intention)throw new Error('No se permite modificar las rutas o identidad del protocolo.');validateProtocolBase(m,projectId,latest.baseline,latest.binding?.exclusions,latest.deliveries.flatMap(d=>d.protocol?[d.protocol.manifest.deliveryId]:[]));verifyProtocolPayload(m,r.preview.files);}
  const id=crypto.randomUUID();const identity=deliveryIdentity(latest.deliveries,r.version,id,latest.lastRestore);const rules=latest.binding?.exclusions??defaultExclusions;
  const captured=await captureDelivery(r.source,latest.baseline,r.prefix,r.full,rules,r.strip,r.preview.files);
  if(r.protocol)verifyProtocolPayload(r.protocol.manifest,captured.files);
  const beforeSave=useDevelopmentStore.getState().projects[projectId]??emptyWorkspace;
  if(beforeSave.referenceNeedsReview||beforeSave.deliveries!==latest.deliveries||beforeSave.baseline!==latest.baseline||beforeSave.binding!==latest.binding||beforeSave.deliveries.some(isPendingDelivery))throw new Error('La referencia o contexto cambió durante la captura. Vuelve a analizar.');
  const snapshot=createSnapshot(projectId,'delivery',`${r.version} · ${r.source.name}`,captured.files,rules,{deliveryId:id,version:r.version});
  await saveSnapshot(snapshot,captured);
  const delivery:Delivery={id,...identity,...(r.protocol?{protocol:r.protocol}:{}),snapshotId:snapshot.id,version:r.version,intention:r.intention,archive:r.source.name,sourceKind:r.source.kind,destinationPrefix:r.prefix.trim().replace(/\/$/,''),strippedLevels:r.strip,full:r.full,excludedCount:r.preview.excluded.length,createdAt:new Date().toISOString(),changes:r.preview.changes,appliedAt:null,verifiedAt:null,checks:[]};
  update(projectId,x=>{if(x.referenceNeedsReview||x.deliveries!==latest.deliveries||x.baseline!==latest.baseline||x.binding!==latest.binding||x.deliveries.some(isPendingDelivery))throw new Error('El contexto o referencia cambió. La copia entrante quedó en Archivos → Copias recuperables, sin registrar la entrega.');return attachTestPlan(x,delivery);});chooseDelivery(id);setError('');const registered=useDevelopmentStore.getState().projects[projectId]?.deliveries.find(x=>x.id===id);if(!registered)throw new Error('No se pudo registrar la entrega.');return registered;
 }
 async function applySelected(delivery:Delivery,review?:ConflictReview,stage?:(s:string)=>void){
  stage?.('Comprobando la carpeta y preparando respaldo');
  const start=useDevelopmentStore.getState().projects[projectId]??emptyWorkspace;
  const binding=start.binding,handleId=binding?.handleId;
  if(!binding||!handleId||!isAgentHandle(handleId)||!delivery.snapshotId)throw new Error('Conecta una raíz del agente con escritura autorizada.');
  const ensureCurrent=()=>{const latest=useDevelopmentStore.getState().projects[projectId]??emptyWorkspace;if(latest.baseline!==start.baseline||latest.binding!==binding||latest.referenceNeedsReview||!latest.deliveries.some(x=>x===delivery&&isPendingDelivery(x)))throw new Error('El estado del proyecto cambió. Comprueba la carpeta antes de continuar.');};
  ensureCurrent();const root=await loadRoot(handleId);if(!root||agentConnection()?.mode!=='safe-apply')throw new Error('Inicia y conecta el agente con --backup-dir para escribir.');
  const source=await getSnapshot(projectId,delivery.snapshotId);if(!source)throw new Error('No está disponible el contenido de la entrega.');
  const captured=await captureWorkspace(root,binding.exclusions);
  if(review&&(review.baseline!==start.baseline||review.binding!==binding||review.delivery!==delivery||!sameInventory(review.inventory,captured.files)))throw new Error('La carpeta o referencia cambió después de resolver. Vuelve a analizar.');
  const resolved=review?await planResolvedApply(projectId,start,delivery,source,captured.files,review.choices):undefined;
  const plan=resolved??planApply(projectId,start,delivery,source,captured.files);
  if(!stage&&!window.confirm(`Aplicar ${plan.changes.length} archivos a ${root.name}? ${resolved?`Se registrarán ${resolved.resolutions.length} decisiones de conservación o resolución.`:''} Se guardará un respaldo previo. No se eliminarán archivos. Cierra procesos que modifiquen esta carpeta.`))return;
  stage?.('Guardando snapshot de respaldo');const backup=createSnapshot(projectId,'workspace',`Antes de aplicar ${deliveryLabel(start.deliveries,delivery)}`,captured.files,binding.exclusions,{rootName:root.name,rootHandleId:handleId});await saveSnapshot(backup,captured);
  const payload:AgentApplyFile[]=[];for(const row of plan.changes){const f=row.file;const blob=resolved?.changes.find(r=>r.file.path===f.path)?.blob??await readSnapshotFile(source,f.path);payload.push({path:f.path,before:row.before,after:f.sha256,size:f.size,data:await encodeApplyBlob(blob)});}
  if(!sameInventory(await scanDirectory(root,binding.exclusions),captured.files))throw new Error('La carpeta cambió después del respaldo; no se escribió nada.');ensureCurrent();
  // Keep the connection/root unchanged across the final scan and write request.
  if(!(await root.queryPermission({mode:'read'})==='granted'))throw new Error('La conexión cambió.');
  stage?.('Aplicando archivos con respaldo del agente');let receipt;try{receipt=await applyAgent(handleId,delivery.id,payload);}catch(e){throw new Error(`No se confirmó la aplicación. No reintentes sin comprobar el disco y los respaldos del agente. ${e instanceof Error?e.message:String(e)}`);}
  stage?.('Verificando los hashes posteriores');const finalCapture=resolved?await captureWorkspace(root,binding.exclusions):undefined;const result=finalCapture?.files??await scanDirectory(root,binding.exclusions);if(!sameInventory(result,plan.expected))throw new Error(`El inventario posterior no coincide. Respaldo del agente: ${receipt.backupName}. La entrega sigue pendiente.`);ensureCurrent();
  let resolutionSnapshotId:string|undefined;
  if(finalCapture){try{const finalSnapshot=createSnapshot(projectId,'workspace',`Resultado resuelto ${deliveryLabel(start.deliveries,delivery)}`,result,binding.exclusions,{rootName:root.name,rootHandleId:handleId});await saveSnapshot(finalSnapshot,finalCapture);resolutionSnapshotId=finalSnapshot.id;}catch(e){throw new Error(`Se escribió en disco pero no se guardó la copia resultante. No repitas sin revisar ${receipt.backupName}. ${String(e)}`);}}ensureCurrent();
  stage?.('Actualizando inventario e historial');update(projectId,x=>({...x,baseline:result,binding:{...binding,scannedAt:new Date().toISOString()},deliveries:x.deliveries.map(y=>y.id===delivery.id?{...y,appliedAt:new Date().toISOString(),applyReceipt:{id:receipt.id,backupName:receipt.backupName,backupSnapshotId:backup.id,completedAt:receipt.completedAt},...(resolved?{resolution:{decisions:resolved.resolutions,snapshotId:resolutionSnapshotId!}}:{})}:y)}));setObserved(null);
 }
 const importerBlocked=w.referenceNeedsReview?'Confirma un nuevo inventario en Archivos después del descarte o restauración.':w.deliveries.some(isPendingDelivery)?'Comprueba la aplicación de la entrega pendiente antes de registrar otra.':!hasBaseline(w)||w.binding?.mode!=='handle'||!w.binding.handleId?'Vincula la raíz real del proyecto en Archivos.':busy?'Hay una comprobación en curso.':'';
 const masterText=()=>renderContextDocument(w,'master');
 const writeBlocked=!isAgentHandle(w.binding?.handleId)||agentConnection()?.mode!=='safe-apply'||!agentConnection()?.roots.some(r=>`agent:${r.id}`===w.binding?.handleId)?'Conecta la raíz del agente con --backup-dir para aplicar.':'';
 async function inspectZip(reference:Workspace){
  const binding=reference.binding;
  if(!binding?.handleId||binding.mode!=='handle')throw new Error('Vincula la raíz real en Archivos para comparar su contenido.');
  const root=await loadRoot(binding.handleId);if(!root)throw new Error('Reconecta la carpeta vinculada en Archivos.');
  await ensureReadPermission(root);
  if(!sameInventory(await scanDirectory(root,binding.exclusions),reference.baseline))throw new Error('El contenido local cambió. Revisa y confirma el inventario en Archivos antes de comparar un ZIP.');
  if(!sameZipReference(reference,useDevelopmentStore.getState().projects[projectId]??emptyWorkspace))throw new Error('La referencia cambió durante el escaneo.');
 }
 async function registerAndApply(r:ImportRegistration,stage:(s:string)=>void){
  if(busy)throw new Error('Hay otra operación en curso.');if(writeBlocked)throw new Error(writeBlocked);setBusy(true);setError('');
  try{await inspectZip(r.reference);if(creativeImport){const handle=r.reference.binding?.handleId;if(!handle)throw Error('Raíz no vinculada.');if(agentConnection()?.commands&&(await listCommands(handle)).jobs.some(j=>j.state==='running'))throw Error('Detén la aplicación o las pruebas activas antes de incorporar el ZIP.');}const registered=await registerDelivery(r);await applySelected(registered,undefined,stage);return registered.id;}finally{setBusy(false);}
 }
 const chainRoot=w.binding?.handleId;
 const chainCurrent=()=>useDevelopmentStore.getState().projects[projectId]??emptyWorkspace;
 const chainVerify=async()=>{const latest=chainCurrent();if(!chainRoot||latest.binding?.handleId!==chainRoot||latest.referenceNeedsReview||latest.deliveries.some(isPendingDelivery)||agentConnection()?.mode!=='safe-apply')throw Error('Raíz, referencia o entrega pendiente requiere revisión.');await inspectZip(latest);if((await listRecovery(chainRoot)).lock!=='none')throw Error('Existe una transacción bloqueada. Revisa Centro de recuperación.');if(agentConnection()?.commands&&(await listCommands(chainRoot)).jobs.some(j=>j.state==='running'))throw Error('Detén los procesos activos antes de continuar.');};
 const chainAdapter:RunAdapter={verify:chainVerify,reconcile:async row=>{await chainVerify();const latest=chainCurrent();const m=await getSnapshot(projectId,row.snapshotId);if(!m?.chain||m.version!==row.version||m.chain.chainId!==latest.chainRun?.chainId)throw Error('Snapshot incompatible.');const attempts=latest.deliveries.filter(d=>chainVersionKey(d.version)===chainVersionKey(row.version));if(!attempts.length)return {state:'queued'};const d=attempts.at(-1)!;if(d.abandonedAt)return {state:'skipped'};if(!d.appliedAt||!d.snapshotId||!sameInventory((await getSnapshot(projectId,d.snapshotId))?.files??[],m.files)||m.files.some(f=>!latest.baseline.some(b=>b.path===f.path&&b.sha256===f.sha256&&b.size===f.size)))throw Error('La versión registrada no coincide con el snapshot y la referencia actual.');if(latest.deliveries.some(x=>x!==d&&x.appliedAt&&x.appliedAt>=d.appliedAt!))throw Error('Hay una aplicación posterior; no se puede reanudar automáticamente.');return {deliveryId:d.id,state:latest.chainRun?.testEach?'queued':'applied'};},test:id=>runChainTests(projectId,id),prepare:async row=>{
  const reference=chainCurrent();const m=await getSnapshot(projectId,row.snapshotId);if(!m?.chain||m.version!==row.version||m.chain.position!==row.position||m.chain.full!==row.full||m.chain.chainId!==reference.chainRun?.chainId)throw Error('Snapshot de cadena incompatible.');
  if(JSON.stringify(m.exclusions)!==JSON.stringify(reference.binding?.exclusions))throw Error('Las exclusiones cambiaron desde el archivo de la cadena.');
  if(reference.deliveries.some(d=>chainVersionKey(d.version)===chainVersionKey(row.version)))throw Error('La versión ya está registrada; no se duplicará.');
  const source:DeliverySource={kind:'folder',name:m.chain.archive,files:[]};for(const f of m.files)source.files.push({path:f.path,file:new File([await readSnapshotFile(m,f.path)],f.path.split('/').at(-1)!)});
  const preview=await analyzeDelivery(source,reference.baseline,'',row.full,reference.binding!.exclusions);if(!sameInventory(preview.files,m.files))throw Error('El snapshot no coincide con las rutas admitidas.');const summary=zipChangeSummary(preview);if(!summary.writes||!summary.withinLimit)throw Error('Entrega sin cambios o superior al límite de escritura.');
  return async()=>{await chainVerify();if(!sameZipReference(reference,chainCurrent()))throw Error('La referencia cambió antes de aplicar.');return registerAndApply({version:row.version,intention:zipIntention(preview),source,prefix:'',strip:0,full:row.full,preview,reference},()=>{});};
 }};
 const importer=<DeliveryImporter key={projectId} projectId={projectId} workspace={w} creative={creativeImport} onBusy={onImportBusy} onViewer={id=>onOpen?.('playground',id)} rules={rules} blocked={importerBlocked} writeBlocked={writeBlocked} onInspect={inspectZip} onRegister={registerAndApply} runner={chainAdapter} onFiles={()=>onOpen?.('files')} onHistory={()=>onOpen?.('versions',w.deliveries.find(isPendingDelivery)?.id)} onTests={id=>onOpen?.('tests',id)}/>;

 return <section className="sf-card pf-dev"><div hidden={tab!=='develop'}><nav hidden={creativeImport} className="pf-develop-modes" aria-label="Modo de desarrollo"><button type="button" disabled={busy} aria-pressed={developMode==='zip'} onClick={()=>setDevelopMode('zip')}><Archive size={18}/> ZIP Development</button><button type="button" disabled={busy} aria-pressed={developMode==='agents'} onClick={()=>setDevelopMode('agents')}><Network size={18}/> Agent Development</button></nav><div hidden={!creativeImport&&developMode!=='zip'}>{view&&view!=='files'&&importer}</div>{!creativeImport&&developMode==='agents'&&<AgentDevelopmentStudio projectId={projectId} workspace={w} blocked={importerBlocked} onInspect={inspectZip} onZip={()=>setDevelopMode('zip')} onHistory={id=>onOpen?.('versions',id)} onFiles={()=>onOpen?.('files')}/>}</div>{tab!=='develop'&&<><header><div><small>PAIR TIAL / DEVELOPMENT</small><h3>{tab==='tests'?'Pruebas y validación':tab==='files'?'Carpeta e inventario':tab==='docs'?'Contexto del proyecto':'Entregas e implementaciones'}</h3><p>{tab==='tests'?'Resultados de la suite autorizada y validación histórica.':'Registros y comprobaciones del workspace.'}</p></div></header>{!view&&<nav>{(['versions','docs','files'] as const).map(t=><button key={t} className={tab===t?'active':''} onClick={()=>{setTab(t);setObserved(null);}} disabled={busy}>{t==='versions'?'Versiones':t==='docs'?'Documentos':'Archivos'}</button>)}</nav>}
 {error&&<p role="alert">{error}</p>}
 <input ref={folder} type="file" multiple hidden {...{webkitdirectory:'',directory:''}} onChange={e=>{const files=Array.from(e.currentTarget.files??[]);e.currentTarget.value='';if(files.length)void run(async()=>{const root=files[0].webkitRelativePath.split('/')[0];if(tab==='versions'&&w.binding&&root!==w.binding.rootName)throw new Error('La carpeta seleccionada no coincide con el nombre de la raíz registrada.');setObserved(await scanFolder(files,rules));setObservedRoot(root);});}}/>
 {tab==='docs'&&<ContextStudio projectId={projectId}/>}
 {tab==='files'&&<><WorkspaceExplorer files={w.baseline} binding={w.binding}/><WorkspaceBindingPanel key={projectId} projectId={projectId}/><SnapshotPanel key={`snapshots-${projectId}`} projectId={projectId}/>{w.binding?.mode!=='handle'&&<div className="pf-dev-form"><h4>Escaneo manual (alternativa)</h4><p>No conserva permisos ni puede identificar inequívocamente la carpeta. No admite carpetas sin archivos seleccionables. Usa las exclusiones guardadas.</p><button disabled={busy||w.deliveries.some(isPendingDelivery)} onClick={()=>folder.current?.click()}>Seleccionar carpeta</button>{observed&&<><p>{observedRoot} · {observed.length} archivos leídos.</p><button disabled={busy||w.deliveries.some(isPendingDelivery)} onClick={()=>{if(window.confirm('¿Establecer esta carpeta como referencia actual?')){update(projectId,x=>({...x,referenceNeedsReview:false,baseline:observed,binding:{rootName:observedRoot,mode:'manual',boundAt:new Date().toISOString(),scannedAt:new Date().toISOString(),exclusions:rules.slice()}}));setObserved(null);}}}>Establecer referencia manual</button></>}</div>}</>}
 {(tab==='versions'||tab==='tests')&&<>
 {tab==='versions'&&<div className="pf-history-switch" role="group" aria-label="Vista del historial"><button type="button" aria-pressed={historyView==='list'} onClick={()=>setHistoryView('list')}><List size={16}/> Historial</button><button type="button" aria-pressed={historyView==='graph'} onClick={()=>setHistoryView('graph')}><GitBranch size={16}/> Grafo de versiones</button></div>}
 {tab==='tests'?<label>Entrega a evaluar <select aria-label="Entrega a evaluar" value={d?.id??''} disabled={busy||!w.deliveries.length} onChange={e=>chooseDelivery(e.target.value)}>{!w.deliveries.length&&<option value="">Sin entregas</option>}{[...w.deliveries].reverse().map(x=><option key={x.id} value={x.id}>{deliveryLabel(w.deliveries,x)}</option>)}</select></label>:historyView==='graph'?<VersionGraph key={projectId} projectId={projectId} deliveries={w.deliveries} onSelect={id=>{chooseDelivery(id);setHistoryView('list');}} disabled={busy}/>:<VersionHistory projectId={projectId} deliveries={w.deliveries} selectedId={d?.id} onSelect={chooseDelivery} disabled={busy}/>}
 {!d&&<p>No hay entregas registradas. Incorpora un ZIP desde Desarrollo.</p>}{d&&<><h4>{deliveryLabel(w.deliveries,d)} · {{received:'Recibida',applied:'Aplicada · validación pendiente',failed:'Pruebas fallidas',verified:'Validada (declarada)',abandoned:'Descartada sin aplicar'}[deliveryState(d)]}</h4><p>{d.intention}</p>{d.sourceKind&&<p>Origen: {d.archive} · {d.sourceKind==='zip'?'ZIP':d.sourceKind==='folder'?'Carpeta':'Archivos'} · Destino: {d.destinationPrefix||'Raíz'} · {d.strippedLevels??0} niveles retirados · {d.excludedCount??0} excluidos</p>}{tab==='versions'&&<><div className="pf-dev-files">{d.changes.map(c=><div key={c.path}><b>{c.kind}</b> {c.path}</div>)}</div>{d.abandonedAt&&<p>Descartada: {d.abandonReason} · {new Date(d.abandonedAt).toLocaleString()}</p>}{d.resolution&&<p>Aplicación con resolución: {d.resolution.decisions.length} decisiones · snapshot resultante {d.resolution.snapshotId}</p>}{d.applyReceipt&&<p>Aplicación mediante agente · respaldo {d.applyReceipt.backupName} · snapshot previo {d.applyReceipt.backupSnapshotId}</p>}{isPendingDelivery(d)&&<>{d.snapshotId&&isAgentHandle(w.binding?.handleId)&&<div className="pf-dev-form pf-safe-apply"><h4>Aplicación asistida</h4><p>Revisa la lista anterior. El agente conserva los originales en disco y el workspace en Copias recuperables. No elimina archivos ni ejecuta código.</p><button disabled={busy||w.referenceNeedsReview} onClick={()=>void run(()=>applySelected(d))}>{busy?'Operación en curso…':'Respaldar y aplicar entrega'}</button><small>Requiere agente con --backup-dir. Si existen cambios locales, utiliza el resolvedor. Si la aplicación se interrumpió, revisa Archivos → Centro de recuperación antes de reintentar.</small><ConflictResolver key={d.id} projectId={projectId} workspace={w} delivery={d} busy={busy||!!w.referenceNeedsReview} onApply={review=>void run(()=>applySelected(d,review))}/></div>}<p>{d.snapshotId?"Contenido entrante guardado en Copias recuperables (Archivos).":"Entrega antigua: solo metadatos, sin copia entrante."} Antes de reemplazar manualmente, crea una captura de la carpeta original en Archivos. Luego escanea la raíz para comprobar la entrega.</p><button disabled={busy} onClick={()=>{const reason="Descartada por el usuario";if(!window.confirm("¿Descartar la entrega pendiente? Se conservarán el historial y el snapshot; no se revertirán cambios físicos. Revisa el inventario antes de continuar."))return;try{update(projectId,x=>({...x,referenceNeedsReview:true,deliveries:abandonDelivery(x.deliveries,d.id,reason)}));setObserved(null);setError('');}catch(e){setError(String(e));}}}>Descartar entrega pendiente</button><button disabled={busy} onClick={scanResult}>Escanear resultado local</button>{w.binding?.mode==='handle'&&!isAgentHandle(w.binding.handleId)&&canBindDirectory()&&<button disabled={busy} onClick={reconnect}>Reautorizar carpeta</button>}{observed&&observedOwner===d.id&&<button onClick={()=>{const map=new Map(observed.map(f=>[f.path,f]));const mismatches=d.changes.filter(c=>c.after?map.get(c.path)?.sha256!==c.after.sha256:map.get(c.path)?.sha256!==c.before?.sha256);if(mismatches.length){setError(`${mismatches.length} archivos no coinciden: ${mismatches.slice(0,5).map(c=>c.path).join(', ')}`);return;}update(projectId,x=>{if(!x.deliveries.some(y=>y.id===d.id&&isPendingDelivery(y)))throw new Error("La entrega ya no está pendiente.");return {...x,baseline:observed,binding:x.binding?{...x.binding,scannedAt:new Date().toISOString()}:undefined,deliveries:x.deliveries.map(y=>y.id===d.id?{...y,appliedAt:new Date().toISOString()}:y)};});setObserved(null);setError('');}}>Comprobar hashes y registrar aplicación</button>}</>}</>}
<button onClick={()=>download('DEVELOPMENT_PROGRESS.md',masterText())}>Exportar historial maestro</button></> }</>}
 {tab==='tests'&&d?.appliedAt&&<AutomaticTestExecution key={d.id} projectId={projectId} deliveryId={d.id} autoStart={false}/>}
 {(tab==='tests'||!view&&tab==='versions')&&<TestCenter key={projectId} projectId={projectId} workspace={w} delivery={d} busy={busy}/>}
 </>}
 </section>;
}
