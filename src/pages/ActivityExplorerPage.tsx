import { ActivityHistory } from "../features/activity/components/ActivityHistory";
import { useState } from "react";
import { useLedgerEntries } from "../features/ledger/ledger";
import { useActionStore } from "../features/actions/action.store";
import { OPERATIONS, TARGETS, DOMAINS } from "../features/actions/action.types";
import type { Operation, Target, Domain } from "../features/actions/action.types";
import "./ActivityExplorerPage.css";

export function ActivityExplorerPage() {
  const entries = useLedgerEntries();
  const {definitions, attributions, addDefinition, attribute, removeAttribution} = useActionStore();
  const [selected,setSelected] = useState("");
  const [action,setAction] = useState("");
  const [seconds,setSeconds] = useState(60);
  const [intention,setIntention] = useState("");
  const [result,setResult] = useState("");
  const [name,setName] = useState("");
  const [operation,setOperation] = useState<Operation>("add");
  const [target,setTarget] = useState<Target>("entity");
  const [domains,setDomains] = useState<Domain[]>(["digital"]);
  const [children,setChildren] = useState<string[]>([]);
  const [message,setMessage] = useState("");
  const entry = entries.find(e => e.id === selected);
  const records = attributions.filter(a => a.sessionId === selected);
  const used = records.reduce((n,a) => n+a.seconds,0);
  const total = entries.reduce((n,e) => n+e.durationSeconds,0);
  const classified = attributions.filter(a => entries.some(e => e.id === a.sessionId)).reduce((n,a) => n+a.seconds,0);
  return <main className="sf-cam">
    <header><small> PAIRTIAL SENSE / CAM 0.1 </small><h2>Explorador de acciones</h2><p className="sf-muted">Registro temporal y laboratorio de transformaciones causales.</p></header>
    <div className="sf-cam-metrics">{[["Tiempo registrado",total],["Tiempo atribuido",classified],["Sin clasificar",Math.max(0,total-classified)]].map(([label,value]) => <section className="sf-card" key={label}><small>{label}</small><h3>{Math.round(Number(value)/60)} min</h3></section>)}</div>
    <div className="sf-cam-grid">
      <section className="sf-card"><h3>Registro de sesiones</h3>{entries.length === 0 && <p className="sf-muted">Finaliza una sesión para comenzar.</p>}{entries.map(e => <button type="button" className={`sf-cam-entry ${selected===e.id?"active":""}`} key={e.id} onClick={()=>{setSelected(e.id);setMessage("");}}><strong>{e.title}</strong><small>{e.source} · {Math.round(e.durationSeconds/60)} min · {new Date(e.endedAt).toLocaleDateString()}</small></button>)}</section>
      <section className="sf-card"><h3>Atribución causal</h3>{entry ? <><p>{entry.title} · {Math.max(0,entry.durationSeconds-used)} s disponibles</p><form onSubmit={e=>{e.preventDefault();const ok=attribute({sessionId:selected,actionId:action,seconds,intention,result});setMessage(ok?"Acción registrada":"Revisa la acción y el tiempo disponible");if(ok){setIntention("");setResult("");}}}><label>Acción<select required value={action} onChange={e=>setAction(e.target.value)}><option value="">Seleccionar</option>{definitions.map(d=><option key={d.id} value={d.id}>{d.name}</option>)}</select></label><label>Duración (segundos)<input type="number" min={1} max={Math.max(1,entry.durationSeconds-used)} value={seconds} onChange={e=>setSeconds(Number(e.target.value))}/></label><label>Intención<input value={intention} onChange={e=>setIntention(e.target.value)}/></label><label>Resultado declarado<input value={result} onChange={e=>setResult(e.target.value)}/></label><button disabled={used>=entry.durationSeconds}>Atribuir tiempo</button></form>{records.map(r=><div className="sf-cam-record" key={r.id}><strong>{definitions.find(d=>d.id===r.actionId)?.name} · {r.seconds} s</strong><small>{r.intention} → {r.result}</small><button onClick={()=>removeAttribution(r.id)}>Quitar atribución</button></div>)}</>:<p className="sf-muted">Selecciona una sesión. Clasificar es opcional.</p>}</section>
      <section className="sf-card"><h3>Ontología experimental</h3><p className="sf-muted">Operadores y dominios provisionales, no una taxonomía universal demostrada.</p>{definitions.map(d=><div className="sf-cam-record" key={d.id}><strong>{d.name}</strong><small>{d.operation} / {d.target} · {d.domains.join(", ")}</small>{d.children.length>0 && <small>Componentes: {d.children.map(id=>definitions.find(x=>x.id===id)?.name).join(" → ")}</small>}</div>)}</section>
      <section className="sf-card"><h3>Nueva acción</h3><form onSubmit={e=>{e.preventDefault();const ok=addDefinition({name,operation,target,domains,children});setMessage(ok?"Definición creada":"Completa nombre y dominios");if(ok){setName("");setChildren([]);}}}><label>Nombre<input required value={name} onChange={e=>setName(e.target.value)}/></label><label>Operador<select value={operation} onChange={e=>{const v=OPERATIONS.find(x=>x===e.target.value);if(v)setOperation(v);}}>{OPERATIONS.map(x=><option key={x}>{x}</option>)}</select></label><label>Elemento<select value={target} onChange={e=>{const v=TARGETS.find(x=>x===e.target.value);if(v)setTarget(v);}}>{TARGETS.map(x=><option key={x}>{x}</option>)}</select></label><fieldset><legend>Dominios</legend>{DOMAINS.map(d=><label key={d}><input type="checkbox" checked={domains.includes(d)} onChange={()=>setDomains(old=>old.includes(d)?old.filter(x=>x!==d):[...old,d])}/>{d}</label>)}</fieldset><fieldset><legend>Componentes opcionales (orden de selección)</legend>{definitions.map(d=><label key={d.id}><input type="checkbox" checked={children.includes(d.id)} onChange={()=>setChildren(old=>old.includes(d.id)?old.filter(x=>x!==d.id):[...old,d.id])}/>{d.name}</label>)}</fieldset><button>Crear definición</button></form></section>
    </div><p role="status">{message}</p><details><summary>Administrar historial de sesiones</summary><ActivityHistory/></details>
  </main>;
}
