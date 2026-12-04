import {create} from 'zustand';
import {writeDnaDraft,type DnaDrafts} from './dna-drafts';
import type {DnaDocumentId} from './project-dna';
// Intentionally session-only: persistence and repository binding belong to Connected Interfaces.
export const useDnaDraftStore=create<{drafts:DnaDrafts;setDraft:(projectId:string,id:DnaDocumentId,text:string)=>void}>(set=>({
 drafts:new Map(),
 setDraft:(projectId,id,text)=>set(state=>({drafts:writeDnaDraft(state.drafts,projectId,id,text)})),
}));
