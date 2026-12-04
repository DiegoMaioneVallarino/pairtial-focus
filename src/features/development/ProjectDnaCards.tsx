import {ArrowLeft,ArrowRight,BookOpen,ClipboardList,Network,Palette,FolderTree,Route,ClipboardCheck} from 'lucide-react';
import {dnaDocuments,readDnaDocument,type DnaDocumentId} from './project-dna';
import './ProjectDnaCards.css';
const icons={features:ClipboardList,architecture:Network,visual:Palette,files:FolderTree,roadmap:Route,checklist:ClipboardCheck};
function DocumentArt({id,tone}:{id:DnaDocumentId;tone:string}){
 const Icon=icons[id];
 return <div className="pf-dna-art" aria-hidden="true" style={{color:tone}}><svg viewBox="0 0 152 112" fill="none"><ellipse cx="76" cy="99" rx="48" ry="7" fill="currentColor" opacity=".12"/><rect x="38" y="18" width="77" height="76" rx="17" transform="rotate(12 76 56)" fill="currentColor" fillOpacity=".13" stroke="currentColor" strokeOpacity=".24"/><rect x="35" y="16" width="77" height="76" rx="17" transform="rotate(-9 73 54)" fill="white" fillOpacity=".54" stroke="white" strokeWidth="2"/><rect x="45" y="25" width="63" height="63" rx="16" fill="currentColor" fillOpacity=".16" stroke="white" strokeWidth="2"/><circle cx="117" cy="24" r="4" fill="currentColor" opacity=".38"/><circle cx="28" cy="80" r="3" fill="currentColor" opacity=".3"/></svg><Icon size={38} strokeWidth={1.65}/></div>;
}
export function ProjectDnaCards({projectName,selected,onSelect,onLegacy}:{projectName:string;selected:string|null;onSelect:(id:DnaDocumentId|null)=>void;onLegacy:()=>void}){
 const active=readDnaDocument(selected);
 return <section className="sf-card pf-dna" aria-label="Project DNA">
 <header className="pf-dna-head"><div><small>PROJECT DNA · SPECS</small><h3>ADN del proyecto</h3><p>Seis documentos que definen y registran la evolución de {projectName}.</p></div><BookOpen size={26}/></header>
 <div className="pf-dna-grid">{dnaDocuments.map(d=><button key={d.id} type="button" className="pf-dna-card" aria-pressed={active?.id===d.id} onClick={()=>onSelect(d.id)}><DocumentArt id={d.id} tone={d.tone}/><span className="pf-dna-question">{d.question}</span><strong>{d.title}</strong><span className="pf-dna-desc">{d.description}</span><span className="pf-dna-card-foot"><small>Vista previa</small><ArrowRight size={17}/></span></button>)}</div>
 {active&&<div className="pf-dna-preview" aria-label={`Vista previa de ${active.title}`}><div className="pf-dna-preview-head"><div><small>DOCUMENTO · VISTA PREVIA</small><h4>{active.title}</h4><code>{active.file}</code></div><button type="button" onClick={()=>onSelect(null)}><ArrowLeft size={16}/> Cerrar</button></div><p>{active.description}</p><div className="pf-dna-topics">{active.topics.map(t=><span key={t}>{t}</span>)}</div><p>La edición y el contenido de este documento se incorporarán en la siguiente etapa. No hay contenido DNA registrado desde esta vista.</p></div>}
 <footer className="pf-dna-footer"><span>Superficie visual · sin análisis de IA ni verificación automática todavía.</span><button type="button" onClick={onLegacy}><BookOpen size={16}/> Documentos actuales <ArrowRight size={15}/></button></footer>
 </section>;
}
