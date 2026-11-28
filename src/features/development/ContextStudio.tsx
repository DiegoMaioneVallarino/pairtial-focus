import {AIContextBuilder} from './AIContextBuilder';
import {ArchitectureSynchronizer} from './ArchitectureSynchronizer';
import { useEffect, useMemo, useRef, useState } from 'react';
import { useDevelopmentStore, emptyWorkspace } from './development.store';
import { contextDocuments, contextCount, contextWithinLimit, hasDocument, isContextReady, readContextFile, contextTemplate, type ContextKey } from './context-setup';
import { diffContext, HISTORY_LIMIT, type RevisionSource } from './context-history';
import { GENERATED_START, GENERATED_END } from './context-format';
import { contextEntries, downloadContextFile, makeContextZip, renderContextDocument } from './context-export';
import { useProjectsStore } from '../projects/projects.store';
import './context-studio.css';

const labels:Record<RevisionSource,string>={initial:'Inicial',edit:'Edición',import:'Importación',restore:'Restauración',legacy:'Anterior al historial'};
const dateLabel=(value:string|null)=>value?new Date(value).toLocaleString('es-MX'):'Fecha no registrada';
export function ContextStudio({projectId}:{projectId:string}) {
  const w=useDevelopmentStore(s=>s.projects[projectId]??emptyWorkspace);
  const projectName=useProjectsStore(s=>s.projects.find(p=>p.id===projectId)?.name??'Proyecto');
  const [key,setKey]=useState<ContextKey>('specification');
  const [mode,setMode]=useState<'edit'|'history'|'export'|'sync'|'ai'>('edit');
  const [draft,setDraft]=useState(w.specification), [base,setBase]=useState(w.specification);
  const [source,setSource]=useState<RevisionSource>('edit'), [note,setNote]=useState('');
  const [message,setMessage]=useState(''), [error,setError]=useState(''), [busy,setBusy]=useState(false);
  const [selected,setSelected]=useState(''), [page,setPage]=useState(0), [includeHistory,setIncludeHistory]=useState(false);
  const [onlyChanges,setOnlyChanges]=useState(true);
  const fileInput=useRef<HTMLInputElement>(null);
  const dirty=draft!==base, stale=w[key]!==base;
  const revisions=w.contextHistory?.[key]??[];
  const revision=revisions.find(r=>r.id===selected)??revisions[revisions.length-1];
  const delta=useMemo(()=>diffContext(revision?.content??w[key],w[key]),[revision,w,key]);
  const visibleLines=useMemo(()=>onlyChanges?delta.lines.filter(l=>l.kind!=='same'):delta.lines,[delta,onlyChanges]);
  const historySize=new TextEncoder().encode(JSON.stringify(w.contextHistory??{})).length;
  const info=contextDocuments.find(d=>d.key===key)!;
  useEffect(()=>{if(!dirty){setDraft(w[key]);setBase(w[key]);}},[w,key,dirty]);
  useEffect(()=>{if(!dirty)return;const warn=(e:BeforeUnloadEvent)=>{e.preventDefault();e.returnValue='';};window.addEventListener('beforeunload',warn);return()=>window.removeEventListener('beforeunload',warn);},[dirty]);
  const fail=(e:unknown)=>{setMessage('');setError(e instanceof Error?e.message:String(e));};
  const run=(fn:()=>void)=>{setError('');setMessage('');try{fn();}catch(e){fail(e);}};
  function discard(next:ContextKey=key){setKey(next);setDraft(w[next]);setBase(w[next]);setNote('');setSource('edit');setSelected('');setPage(0);setError('');setMessage('');}
  function selectDocument(next:ContextKey){if(next===key)return;if(dirty&&!window.confirm('Hay cambios sin guardar. ¿Descartarlos?'))return;discard(next);if(mode==='sync')setMode('edit');}
  function save(){run(()=>{
    if(!dirty)return;
    if(!contextWithinLimit(draft))throw new Error('El documento supera 256 KB.');
    if(draft.includes(GENERATED_START)||draft.includes(GENERATED_END))throw new Error('Las secciones generadas son de solo lectura. Importa el archivo para separar su contenido editable.');
    if(key==='master'&&base&&!window.confirm('¿Guardar una nueva revisión del manual maestro? La anterior y el historial de entregas se conservarán.'))return;
    useDevelopmentStore.getState().update(projectId,current=>{if(current[key]!==base)throw new Error('El documento cambió desde que lo abriste. Copia tu borrador y vuelve a cargar la revisión actual.');return {...current,[key]:draft};},{source,note});
    setBase(draft);setNote('');setSource('edit');setMessage('Revisión guardada. Confirma el contexto nuevamente si corresponde.');
  });}
  async function importFile(file:File){setBusy(true);setError('');try{const content=await readContextFile(file);if(dirty&&!window.confirm('¿Sustituir el borrador sin guardar?'))return;setDraft(content);setSource('import');setNote(`Importación: ${file.name}`);setMode('edit');setMessage('Importación preparada. Revisa y guarda para crear una revisión. Las secciones generadas reconocidas no se importan.');}catch(e){fail(e);}finally{setBusy(false);}}
  function restore(){run(()=>{if(!revision||revision.content===w[key])return;if(dirty)throw new Error('Guarda o descarta el borrador antes de restaurar.');if(!window.confirm('¿Restaurar esta revisión? Se creará otra revisión; no se eliminará el historial.'))return;const expected=w[key];useDevelopmentStore.getState().update(projectId,current=>{if(current[key]!==expected)throw new Error('El documento cambió. Vuelve a seleccionar la revisión.');return {...current,[key]:revision.content};},{source:'restore',restoredFrom:revision.id,note:'Restauración de una revisión histórica'});setDraft(revision.content);setBase(revision.content);setSelected('');setPage(0);setMessage('Revisión restaurada sin eliminar el historial.');});}
  function exportZip(){run(()=>{if(dirty)throw new Error('Guarda o descarta el borrador antes de exportar.');if(!window.confirm('El paquete incluye los documentos y datos registrados. Revisa posibles secretos antes de compartirlo. ¿Exportar?'))return;const entries=contextEntries(w,{id:projectId,name:projectName},includeHistory);const filename=projectName.replace(/[^\p{L}\p{N}._-]+/gu,'-').slice(0,80)||'proyecto';downloadContextFile(`${filename}-context.zip`,new Blob([makeContextZip(entries)],{type:'application/zip'}));setMessage('Paquete preparado para descarga. No incluye código fuente.');});}
  const generated=key==='specification'?'':renderContextDocument(w,key).slice(w[key].length);
  return <div className="pf-context-studio">
    <div className="pf-cs-heading"><div><small>CONTEXT FOUNDATION</small><h3>Documentos maestros</h3><p>El contexto de {projectName}, con revisiones y evidencia independiente.</p></div><div className="pf-cs-status"><strong>{contextCount(w)}/3</strong><span>{isContextReady(w)?'Contexto revisado':'Revisión pendiente / no registrada'}</span></div></div>
    <div className="pf-cs-docs">{contextDocuments.map(d=><button type="button" key={d.key} disabled={busy} aria-pressed={key===d.key} onClick={()=>selectDocument(d.key)}><strong>{d.name}</strong><span>{d.file}</span><span>{hasDocument(w[d.key])?'Preparado':'Incompleto'} · {w.contextHistory?.[d.key]?.length??0} revisiones</span></button>)}</div>
    <nav aria-label="Vista del contexto">{(['edit','history','export','sync','ai'] as const).filter(m=>m!=='sync'||key==='architecture').map(m=><button key={m} type="button" disabled={busy} className={mode===m?'active':''} onClick={()=>{setMode(m);setPage(0);}}>{m==='edit'?'Editor':m==='history'?'Historial y diferencias':m==='sync'?'Sincronizar arquitectura':m==='ai'?'AI Context Builder':'Exportar contexto'}</button>)}</nav>
    {error&&<p role="alert">{error}</p>}{message&&<p role="status" className="pf-cs-message">{message}</p>}{dirty&&<p className="pf-cs-warning">Borrador sin guardar. Guarda antes de salir del panel; los cambios no forman parte del contexto exportable.</p>}
    {mode==='edit'&&<><div className="pf-cs-toolbar"><strong>{info.file}</strong><span>{new TextEncoder().encode(draft).length.toLocaleString('es-MX')} bytes</span><button disabled={busy} type="button" onClick={()=>fileInput.current?.click()}>Importar Markdown</button><input ref={fileInput} hidden type="file" accept=".md,.markdown,.txt" onChange={e=>{const f=e.currentTarget.files?.[0];e.currentTarget.value='';if(f)void importFile(f);}}/><button disabled={busy} onClick={()=>{if(!dirty&&!draft||window.confirm('¿Usar una plantilla en el borrador?')){setDraft(contextTemplate(key,projectName));setSource('edit');}}}>Plantilla</button></div>
    {stale&&<p role="alert">Hay una revisión más reciente. Descarta el borrador o copia tus cambios antes de recargar.</p>}
    <textarea className="pf-cs-editor" rows={15} spellCheck={false} aria-label={info.name} value={draft} onChange={e=>setDraft(e.target.value)}/>
    <div className="pf-cs-toolbar"><input aria-label="Nota de revisión" placeholder="Nota de revisión (opcional)" maxLength={300} value={note} onChange={e=>setNote(e.target.value)}/><button disabled={!dirty||busy} onClick={()=>{if(window.confirm('¿Descartar cambios sin guardar?'))discard();}}>Descartar</button><button className="active" disabled={!dirty||stale||busy} onClick={save}>Guardar revisión</button></div>
    {generated&&<details className="pf-cs-generated"><summary>{key==='master'?'Historial de entregas protegido':'Inventario generado'} · Solo lectura</summary><pre>{generated}</pre></details>}</>}
    {mode==='sync'&&key==='architecture'&&<ArchitectureSynchronizer projectId={projectId} dirty={dirty}/>}
    {mode==='history'&&<><div className="pf-cs-toolbar"><strong>{info.name}</strong><span>{revisions.length} revisiones registradas</span><span>{Math.ceil(historySize/1024)} / {HISTORY_LIMIT/1024} KiB de historial</span></div>{!revisions.length?<p>No hay revisiones registradas. Al guardar el primer cambio se conservará el contenido anterior, sin inventar su fecha.</p>:<div className="pf-cs-history"><aside>{[...revisions].reverse().map((r,i)=><button key={r.id} className={revision?.id===r.id?'active':''} onClick={()=>{setSelected(r.id);setPage(0);}}><strong>R{revisions.length-i} · {labels[r.source]}</strong><span>{dateLabel(r.createdAt)}</span>{r.note&&<span>{r.note}</span>}</button>)}</aside><div className="pf-cs-diff"><div className="pf-cs-toolbar"><strong>Revisión seleccionada → actual</strong><span className="pf-cs-added">+{delta.lines.filter(l=>l.kind==='add').length}</span><span className="pf-cs-removed">−{delta.lines.filter(l=>l.kind==='remove').length}</span><label><input type="checkbox" checked={onlyChanges} onChange={e=>{setOnlyChanges(e.target.checked);setPage(0);}}/> Solo cambios</label></div>{delta.approximate&&<p>Comparación simplificada por tamaño (bloques completos).</p>}{!visibleLines.length&&<p>Sin diferencias.</p>}<div className="pf-cs-lines">{visibleLines.slice(page*200,(page+1)*200).map((l,i)=><div className={`pf-cs-line ${l.kind}`} key={page*200+i}><span>{l.before??''}</span><span>{l.after??''}</span><b>{l.kind==='add'?'+':l.kind==='remove'?'−':' '}</b><code>{l.text||' '}</code></div>)}</div><div className="pf-cs-toolbar"><button disabled={!page} onClick={()=>setPage(p=>p-1)}>Anterior</button><span>{page+1} / {Math.max(1,Math.ceil(visibleLines.length/200))}</span><button disabled={(page+1)*200>=visibleLines.length} onClick={()=>setPage(p=>p+1)}>Siguiente</button></div><details className="pf-cs-generated"><summary>Ver contenido íntegro de la revisión</summary><pre>{revision?.content}</pre></details><div className="pf-cs-toolbar"><button disabled={!revision||dirty||revision.content===w[key]} onClick={restore}>Restaurar como nueva revisión</button></div></div></div>}</>}
    {mode==='ai'&&<AIContextBuilder projectId={projectId} projectName={projectName} dirty={dirty}/>}
    {mode==='export'&&<div className="pf-cs-export"><h4>Paquete de contexto para IA</h4><p>Incluye los tres documentos vigentes, el inventario, el historial de entregas, los requisitos registrados y los registros de pruebas declarados. No contiene archivos fuente ni adjuntos de Evidence Manager; estos se exportan por separado desde Pruebas.</p><div className="pf-dev-files">{contextEntries(w,{id:projectId,name:projectName},includeHistory).map(e=><div key={e.path}>{e.path} · {new TextEncoder().encode(e.content).length.toLocaleString('es-MX')} bytes</div>)}</div><label><input type="checkbox" checked={includeHistory} onChange={e=>setIncludeHistory(e.target.checked)}/> Incluir revisiones históricas completas (pueden contener información sensible)</label><p>Revisa nombres de archivos, documentos y notas antes de compartir. No se realiza detección automática de secretos.</p><div className="pf-cs-toolbar"><button disabled={dirty} onClick={()=>run(()=>downloadContextFile(info.file,new Blob([renderContextDocument(w,key)],{type:'text/markdown;charset=utf-8'})))}>Exportar {info.file}</button><button className="active" disabled={dirty} onClick={exportZip}>Exportar contexto ZIP</button></div></div>}
  </div>;
}
