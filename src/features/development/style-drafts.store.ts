import {create} from 'zustand';
import {updateStyleDraft,type StyleDraft,type StyleDrafts} from './style-drafts';
// Visual exploration only, independent of approved Visual Alignments.
export const useStyleDraftStore=create<{drafts:StyleDrafts;update:(projectId:string,change:(draft:StyleDraft)=>StyleDraft)=>void}>(set=>({drafts:new Map(),update:(projectId,change)=>set(s=>({drafts:updateStyleDraft(s.drafts,projectId,change)}))}));
