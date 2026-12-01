import type {Delivery,Workspace} from './development.store';
import type {AuthorizedCommand,CommandJob} from './local-agent';
export const preparationSteps=['Comprobar archivos','Guardar respaldo','Preparar dependencias','Ejecutar pruebas','Iniciar aplicación','Abrir visualizador'] as const;
export function dependencyChanges(d:Pick<Delivery,'changes'>){return d.changes.some(c=>['added','modified'].includes(c.kind)&&/(^|\/)(package\.json|package-lock\.json|npm-shrinkwrap\.json|pnpm-lock\.yaml|yarn\.lock|bun\.lockb?|requirements[^/]*\.txt|pyproject\.toml|poetry\.lock|uv\.lock|Cargo\.toml|Cargo\.lock|go\.mod|go\.sum|Gemfile(?:\.lock)?|composer\.(?:json|lock))$/i.test(c.path));}
export function preparationCommands(commands:AuthorizedCommand[],needsInstall:boolean){const install=commands.find(c=>c.id==='dependency-install'&&!c.reporter),tests=commands.filter(c=>c.reporter==='node-test'),launch=commands.find(c=>c.id==='user-test'&&!c.reporter);if(needsInstall&&!install)throw Error('Las dependencias cambiaron: falta el comando autorizado dependency-install.');if(tests.length!==1)throw Error('Se requiere exactamente una suite node-test autorizada.');if(!launch)throw Error('Falta el comando autorizado user-test.');return {install:needsInstall?install:undefined,test:tests[0],launch};}
export function successfulCommand(job:CommandJob){return job.state==='passed'&&job.exitCode===0&&!job.stopReason;}
// One-shot handoff, tied to the exact workspace after the recorded suite.
const tickets=new Map<string,{id:string;workspace:Workspace;revision:string}>();
export function requestPreparedLaunch(projectId:string,id:string,workspace:Workspace,revision:string){tickets.set(projectId,{id,workspace,revision});}
export function hasPreparedLaunch(projectId:string,id:string){return tickets.get(projectId)?.id===id;}
export function consumePreparedLaunch(projectId:string,id:string,workspace:Workspace){const t=tickets.get(projectId);tickets.delete(projectId);return t?.id===id&&t.workspace===workspace?t.revision:undefined;}
