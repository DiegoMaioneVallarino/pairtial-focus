import {useState} from 'react';
import {ArrowLeft,BookOpen,Pencil} from 'lucide-react';
import {readDnaDraft} from './dna-drafts';
import {useDnaDraftStore} from './dna-drafts.store';
import type {dnaDocuments} from './project-dna';
import './DnaDocumentWorkspace.css';
type DocumentDefinition=typeof dnaDocuments[number];
export function DnaDocumentWorkspace({projectId,document,onClose}:{projectId:string;document:DocumentDefinition;onClose:()=>void}){
 const [mode,setMode]=useState<'read'|'edit'>('read');
 const draft=useDnaDraftStore(s=>readDnaDraft(s.drafts,projectId,document.id));
 const setDraft=useDnaDraftStore(s=>s.setDraft);
 return <div className="pf-dna-preview pf-dna-document" aria-label={`Documento ${document.title}`}>
  <div className="pf-dna-preview-head"><div><small>PROJECT DNA · DOCUMENTO</small><h4>{document.title}</h4><code>{document.file}</code></div><button type="button" onClick={onClose}><ArrowLeft size={16}/> Cerrar</button></div>
  <p>{document.description}</p>
  <div className="pf-dna-document-bar"><div className="pf-dna-document-modes" role="group" aria-label="Modo del documento"><button type="button" aria-pressed={mode==='read'} onClick={()=>setMode('read')}><BookOpen size={17}/> Leer</button><button type="button" aria-pressed={mode==='edit'} onClick={()=>setMode('edit')}><Pencil size={17}/> Redactar</button></div><span role="status">{draft.length?'Borrador en memoria':'Sin contenido'} · {draft.length} caracteres</span></div>
  <div className="pf-dna-document-grid">
   <div className="pf-dna-sheet">
    {mode==='edit'?<textarea aria-label={`Redactar ${document.title}`} value={draft} onChange={e=>setDraft(projectId,document.id,e.target.value)} placeholder="Describe aquí tus especificaciones en lenguaje natural…" spellCheck/>:draft.length?<div className="pf-dna-sheet-text">{draft}</div>:<div className="pf-dna-sheet-empty"><BookOpen size={38}/><strong>Tu documento empieza aquí</strong><p>Redacta las decisiones de tu proyecto en lenguaje natural, sin campos obligatorios.</p><button type="button" onClick={()=>setMode('edit')}><Pencil size={17}/> Comenzar a redactar</button></div>}
   </div>
   <aside className="pf-dna-document-guide"><small>GUÍA DE CONTENIDO</small><div className="pf-dna-topics">{document.topics.map(t=><span key={t}>{t}</span>)}</div><p>Orientaciones opcionales, no requisitos de formato.</p>{document.id==='checklist'&&<p>Este borrador no verifica ninguna build ni registra contratos aprobados.</p>}</aside>
  </div>
  <p className="pf-dna-draft-notice">Borrador temporal: se conserva al navegar entre documentos y proyectos durante esta sesión. Al cerrar o recargar Glass se pierde. No escribe archivos, no registra commits y no envía información a una IA.</p>
 </div>;
}
