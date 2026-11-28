import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import type { GitCommit } from '../pearl/pearl-data';
import type { FileRecord, Change } from './archive';
export type CheckStatus = 'pending' | 'passed' | 'failed';
export interface Check { name: string; status: CheckStatus; evidence: string }
export interface Delivery { id: string; version: string; intention: string; archive: string; createdAt: string; changes: Change[]; appliedAt: string | null; verifiedAt: string | null; checks: Check[] }
export interface Workspace { commits?: GitCommit[]; coverVariant?: number; specification: string; architecture: string; master: string; baseline: FileRecord[]; deliveries: Delivery[] }
export const emptyWorkspace: Workspace = { specification:'', architecture:'', master:'', baseline:[], deliveries:[] };
interface State { projects: Record<string,Workspace>; update: (id:string, fn:(w:Workspace)=>Workspace)=>void }
export const useDevelopmentStore=create<State>()(persist(set=>({projects:{},update:(id,fn)=>set(s=>({projects:{...s.projects,[id]:fn(s.projects[id]??emptyWorkspace)}}))}),{name:'pairtial-development-v1'}));
