export const OPERATIONS = ["add", "modify", "remove", "maintain", "prevent"] as const;
export const TARGETS = ["entity", "property", "relation", "process", "flow", "constraint"] as const;
export const DOMAINS = ["physical", "biological", "cognitive", "informational", "symbolic", "social", "economic", "digital"] as const;
export type Operation = typeof OPERATIONS[number];
export type Target = typeof TARGETS[number];
export type Domain = typeof DOMAINS[number];
export interface ActionDefinition {
  id: string;
  name: string;
  operation: Operation;
  target: Target;
  domains: Domain[];
  children: string[];
}
export interface ActionAttribution {
  id: string;
  sessionId: string;
  actionId: string;
  seconds: number;
  intention: string;
  result: string;
  evidence: "declared";
}
