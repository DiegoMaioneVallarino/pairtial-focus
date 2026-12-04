import {create} from 'zustand';
import type {PlannedPath} from './file-alignment';
const empty:readonly PlannedPath[]=[];
export const useFileAlignmentStore=create<{plans:ReadonlyMap<string,readonly PlannedPath[]>;update:(id:string,fn:(old:readonly PlannedPath[])=>readonly PlannedPath[])=>void}>(set=>({plans:new Map(),update:(id,fn)=>set(s=>{const next=new Map(s.plans);next.set(id,fn(next.get(id)??empty));return {plans:next};})}));
export const readFilePlan=(plans:ReadonlyMap<string,readonly PlannedPath[]>,id:string)=>plans.get(id)??empty;
