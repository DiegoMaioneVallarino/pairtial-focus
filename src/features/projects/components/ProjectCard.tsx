
import { PearlArt } from "../../pearl/PearlArt";
import { Link } from "react-router-dom";
import { ArrowUpRight, CalendarDays } from "lucide-react";

import { contextCount, isContextReady } from "../../development/context-setup";
import { useDevelopmentStore } from "../../development/development.store";
import { ProjectLogo } from "./ProjectLogo";
import type { Project } from "../projects.types";
import { getProjectProgress } from "../projects.utils";
import { useTasksStore } from "../../tasks/tasks.store";

const statusLabels = {
  planning: "Planificación",
  active: "Activo",
  paused: "Pausado",
  completed: "Finalizado",
};

interface ProjectCardProps {
  project: Project;
}

export function ProjectCard({ project }: ProjectCardProps) {
  const tasks = useTasksStore((state) => state.tasks);
  const progress = getProjectProgress(tasks, project.id);

  const workspace = useDevelopmentStore(s=>s.projects[project.id]);
  const latest = [...(workspace?.deliveries ?? [])].filter(d=>!d.abandonedAt).sort((a,b)=>b.createdAt.localeCompare(a.createdAt))[0];
  const status = project.status === "paused" ? "En pausa" : latest ? latest.verifiedAt ? "Validado" : "Por verificar" : project.status==="planning"&&workspace?.setup ? isContextReady(workspace)?"Contexto preparado":`Preparación ${contextCount(workspace)}/3` : statusLabels[project.status];
  const variant = workspace?.coverVariant ?? Array.from(project.name).reduce((a,c)=>a+c.charCodeAt(0),0)%3;
  return (
    <Link
      to={`/projects/${project.id}`}
      className="sf-project-card pt-pearl-project"
      style={{
        ["--pf-project-color" as string]: project.color,
      }}
    >
      <div className="sf-project-card-heading pt-pearl-art">
        <PearlArt color={project.color} variant={variant}/>
        <span
          className="sf-project-card-symbol pt-pearl-icon"
          style={{
            background: `${project.color}18`,
            color: project.color,
          }}
        >
          <ProjectLogo project={project} size={32}/>
        </span>


      </div>

      <h3>{project.name}<ArrowUpRight size={16}/></h3>
      <p>{project.description || "Sin descripción"}{latest ? ` · ${latest.version}` : ""}</p>



      <div className="sf-project-progress-heading">
        <span>Tareas · {progress.completed}/{progress.total}</span>
        <strong>{progress.percentage}%</strong>
      </div>

      <div className="sf-project-progress-track pt-pearl-progress">
        <div
          style={{
            width: `${progress.percentage}%`,
            background: project.color,
          }}
        />
      </div>

      <footer className="pf-project-footer"><span className={`sf-project-status ${status==="Validado"?"verified":status==="En pausa"?"paused":""}`}>{status}</span><small><CalendarDays size={14}/> {new Date(latest?.createdAt ?? project.createdAt).toLocaleDateString("es-MX")}</small></footer>
    </Link>
  );
}
