import { useProjectsStore } from './projects.store';
import type { CreateProjectInput } from './projects.types';
import { useDevelopmentStore, emptyWorkspace } from '../development/development.store';
import { contextCount, contextDocuments, contextWithinLimit } from '../development/context-setup';
import type { ContextTexts, ProjectSetup } from '../development/context-setup';
export interface StudioInput extends CreateProjectInput {
  context: ContextTexts;
  setup: Omit<ProjectSetup, 'reviewedAt'>;
  coverVariant: number;
  reviewed: boolean;
  initial?: Pick<import('../development/development.store').Workspace,'baseline'|'binding'|'experimentOrigin'>;
}
/** Keep the existing stores and persistence keys. Never activate a project with unfinished context. */
export function createStudioProject(input: StudioInput): string {
  const {context,setup,coverVariant,reviewed,initial,...identity}=input;
  const name=identity.name.trim();
  if(!name || name.length>100) throw new Error('El nombre debe tener entre 1 y 100 caracteres.');
  if(!/^#[0-9a-f]{6}$/i.test(identity.color)) throw new Error('Color inválido.');
  if(contextDocuments.some(d=>!contextWithinLimit(context[d.key]))) throw new Error('Cada documento debe ocupar como máximo 256 KB.');
  if(reviewed && contextCount(context)!==3) throw new Error('Completa los tres documentos antes de confirmar.');
  const id=useProjectsStore.getState().addProject({...identity,name});
  try {
    useDevelopmentStore.getState().update(id,()=>({...emptyWorkspace,...context,...initial,coverVariant,setup:{...setup,reviewedAt:reviewed?new Date().toISOString():null}}));
  } catch(error) {
    // Best-effort rollback when browser storage refuses the new workspace.
    try { useProjectsStore.getState().deleteProject(id); } finally {
      try { useDevelopmentStore.setState(s=>({projects:Object.fromEntries(Object.entries(s.projects).filter(([key])=>key!==id))})); } catch { /* original storage failure is reported */ }
    }
    throw error;
  }
  return id;
}
