
import { useState } from "react";
import { Plus, Search, LayoutGrid, List } from "lucide-react";

import { useProjectsStore } from "../features/projects/projects.store";
import { ProjectCard } from "../features/projects/components/ProjectCard";
import { ProjectCreationStudio } from "../features/projects/components/ProjectCreationStudio";

import "./ProjectsPage.css";
import {RepositoryRecovery} from "../features/projects/components/RepositoryRecovery";
import type {AgentRoot} from "../features/development/local-agent";
import { useDevelopmentStore } from "../features/development/development.store";

export function ProjectsPage() {
  const projects = useProjectsStore(
    (state) => state.projects
  );

  const [showForm, setShowForm] = useState(false);
  const [recovery,setRecovery]=useState<AgentRoot|null>(null);

  const [query,setQuery] = useState("");
  const [filter,setFilter] = useState("Todos");
  const [list,setList] = useState(false);
  const workspaces = useDevelopmentStore(s=>s.projects);
  const visible = projects.filter(p=>`${p.name} ${p.description}`.toLowerCase().includes(query.toLowerCase()) && (filter==="Todos" || (filter==="Activos" && p.status==="active") || (filter==="En pausa" && p.status==="paused") || (filter==="Por verificar" && !!workspaces[p.id]?.deliveries.some(d=>!d.abandonedAt) && ![...(workspaces[p.id]?.deliveries ?? [])].filter(d=>!d.abandonedAt).sort((a,b)=>b.createdAt.localeCompare(a.createdAt))[0]?.verifiedAt && p.status!=="paused") || (filter==="Validados" && p.status!=="paused" && !![...(workspaces[p.id]?.deliveries ?? [])].filter(d=>!d.abandonedAt).sort((a,b)=>b.createdAt.localeCompare(a.createdAt))[0]?.verifiedAt)));
  if(showForm)return <div className="sf-projects-page"><ProjectCreationStudio recoveryRoot={recovery} onClose={()=>{setShowForm(false);setRecovery(null);}}/></div>;
  return (
    <div className="sf-projects-page">
      <header className="sf-projects-header">
        <div>
          <h2>Mis <em>proyectos</em></h2>
          <p className="sf-muted">
            Tu universo de desarrollo. Gestiona y explora el progreso de tus aplicaciones.
          </p>
        </div>

        <button
          className="sf-project-primary-btn pt-pearl-ring pt-pearl-button pt-pearl-orange"
          disabled={showForm}
          onClick={() => {setRecovery(null);setShowForm(true);}}
        >
          <span className="pt-pearl-bevel"><span className="pt-pearl-face">{<Plus size={17} />}Nuevo proyecto</span></span>
        </button>
      </header>

      <div className="pf-search pt-pearl-search"><Search size={18}/><input aria-label="Buscar proyecto" placeholder="Buscar proyecto..." value={query} onChange={e=>setQuery(e.target.value)}/></div>
      <div className="pf-project-tools"><div className="pf-segments pt-pearl-tabs">{["Todos","Activos","Por verificar","Validados","En pausa"].map(f=><button key={f} aria-pressed={filter===f} onClick={()=>setFilter(f)}>{f}</button>)}</div><div className="pf-segments pt-pearl-tabs"><button aria-label="Cuadrícula" aria-pressed={!list} onClick={()=>setList(false)}><LayoutGrid size={18}/></button><button aria-label="Lista" aria-pressed={list} onClick={()=>setList(true)}><List size={18}/></button></div></div>
      {!showForm&&<RepositoryRecovery disabled={showForm} onRecover={root=>{setRecovery(root);setShowForm(true);}}/>}


      {visible.length === 0 && projects.length > 0 && <p>No hay proyectos que coincidan.</p>}
      {projects.length === 0 ? (
        <section className="sf-card sf-project-empty">
          <h3>Tu próximo gran proyecto comienza aquí.</h3>
          <p>
            Crea un proyecto y organiza sus tareas
            para comenzar a avanzar.
          </p>
        </section>
      ) : (
        <div className={`sf-projects-grid ${list?"pf-list":""}`}>
          {visible.map((project) => (
            <ProjectCard
              key={project.id}
              project={project}
            />
          ))}
        </div>
      )}
    </div>
  );
}
