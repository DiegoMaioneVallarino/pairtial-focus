import {useMemo} from 'react';
import {useGoalsStore} from './goals.store';
import {useProjectsStore} from '../projects/projects.store';
import {useDevelopmentStore} from '../development/development.store';
import {resolveRoadmapStages} from './project-roadmap';
export function useResolvedGoal(projectId?:string){
 const goals=useGoalsStore(s=>s.goals),active=useGoalsStore(s=>s.activeGoalId),projects=useProjectsStore(s=>s.projects),workspaces=useDevelopmentStore(s=>s.projects);
 return useMemo(()=>{const goal=goals.find(g=>g.id===(projectId?projects.find(p=>p.id===projectId)?.goalId:active));return goal?{...goal,stages:resolveRoadmapStages(goal,projects,workspaces)}:undefined;},[goals,active,projects,workspaces,projectId]);
}
