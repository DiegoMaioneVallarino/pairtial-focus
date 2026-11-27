import { create } from "zustand";
import { persist } from "zustand/middleware";
import type { ActionDefinition, ActionAttribution } from "./action.types";
import { getLedgerEntries } from "../ledger/ledger";
const seeds: ActionDefinition[] = [
  {id:"read",name:"Adquirir información",operation:"add",target:"property",domains:["cognitive","informational"],children:[]},
  {id:"create",name:"Crear representación",operation:"add",target:"entity",domains:["symbolic"],children:[]},
  {id:"edit",name:"Modificar artefacto",operation:"modify",target:"property",domains:["digital"],children:[]},
  {id:"connect",name:"Establecer relación",operation:"add",target:"relation",domains:["social"],children:[]},
  {id:"verify",name:"Registrar resultado de verificación",operation:"add",target:"property",domains:["informational"],children:[]},
];
interface State {
  definitions: ActionDefinition[];
  attributions: ActionAttribution[];
  addDefinition: (input: Omit<ActionDefinition,"id">) => boolean;
  attribute: (input: Omit<ActionAttribution,"id"|"evidence">) => boolean;
  removeAttribution: (id: string) => void;
}
export const useActionStore = create<State>()(persist((set,get) => ({
  definitions: seeds, attributions: [],
  addDefinition: input => {
    if (!input.name.trim() || !input.domains.length || input.children.some(id => !get().definitions.some(d => d.id === id))) return false;
    set(s => ({definitions:[...s.definitions,{...input,name:input.name.trim(),id:crypto.randomUUID()}]})); return true;
  },
  attribute: input => {
    const session = getLedgerEntries().find(s => s.id === input.sessionId);
    const used = get().attributions.filter(a => a.sessionId === input.sessionId).reduce((n,a) => n+a.seconds,0);
    if (!session || !get().definitions.some(d => d.id === input.actionId) || !Number.isInteger(input.seconds) || input.seconds <= 0 || used+input.seconds > session.durationSeconds) return false;
    set(s => ({attributions:[...s.attributions,{...input,id:crypto.randomUUID(),evidence:"declared"}]})); return true;
  },
  removeAttribution: id => set(s => ({attributions:s.attributions.filter(a => a.id !== id)})),
}),{name:"silvana-causal-actions",version:1}));
