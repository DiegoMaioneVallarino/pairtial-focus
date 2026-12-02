import { Compass } from "lucide-react";
import "./ProjectsPage.css";

export function DiscoveryPage() {
  return <section className="sf-projects-page" aria-labelledby="discovery-heading">
    <header className="sf-projects-header">
      <div><h2 id="discovery-heading"><Compass size={24} aria-hidden="true" /> Discovery</h2>
        <p className="sf-muted">De una intuición a una experiencia, una especificación y una arquitectura.</p>
        <p className="sf-muted">Espacio reservado para Discovery Lab. Sus herramientas se incorporarán tras aprobar el diseño.</p>
      </div>
    </header>
  </section>;
}
