
import { Outlet, useLocation } from "react-router-dom";

import { Sidebar } from "./Sidebar";
import { LegacyHeader } from "./LegacyHeader";
import { OperationsProvider } from "../../features/dashboard/OperationsContext";
import { Header } from "./Header";

import { ProgressionSync } from "../../features/progression/components/ProgressionSync";

import "./AppShell.css";
import "../../styles/pearl-focus.css";
import "../../styles/pearl-materials.css";
import "../../styles/pearl-brand-bridge.css";
import "../../styles/pearl-compact.css";
import "../../styles/pearl-adaptive.css";
import "../../features/lucid/lucid.css";
import { PearlArt } from "../../features/pearl/PearlArt";

export function AppShell() {
  const path = useLocation().pathname;
  const pearl = ["/","/calendar","/projects","/discovery","/playground","/gallery","/library","/developer-tools","/intelligence"].includes(path) || path.startsWith("/projects/");
  return (
    <OperationsProvider><div className={`sf-app ${pearl?"pf-pearl pt-pearl-scope":""} ${path==="/"?"pf-home":""}`}>
      <ProgressionSync />

      <Sidebar />

      <main className="sf-main">
        {pearl && <PearlArt className="pf-ambient-art" color="#c5b5f4"/>}
        {path === "/" ? <Header /> : !pearl ? <LegacyHeader /> : null}

        <div className="sf-page">
          <Outlet />
        </div>
      </main>
    </div></OperationsProvider>
  );
}
