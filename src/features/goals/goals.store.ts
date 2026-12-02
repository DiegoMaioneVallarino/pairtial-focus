
import { create } from "zustand";
import { persist } from "zustand/middleware";
import { useProjectsStore } from "../projects/projects.store";
import { useDevelopmentStore } from "../development/development.store";
import { resolveRoadmapStages,validateRoadmapBinding,type RoadmapBinding } from "./project-roadmap";

import type {
  Goal,
  CreateGoalInput,
} from "./goals.types";

interface GoalsState {
  goals: Goal[];
  activeGoalId: string | null;

  createGoal: (input: CreateGoalInput, select?:boolean,demo?:boolean) => string;
  selectGoal: (id: string) => void;

  addStage: (
    goalId: string,
    title: string,
    description: string,
    binding?: RoadmapBinding
  ) => void;

  setStageBinding: (goalId:string,stageId:string,binding?:RoadmapBinding)=>void;

  completeStage: (
    goalId: string,
    stageId: string
  ) => void;
}

const initialGoal: Goal = {
  id: "math-goal",
  title: "Aprender matemáticas",
  description: "Dominar los fundamentos matemáticos.",
  createdAt: new Date().toISOString(),
  durationMonths: 12,
  stages: [
    {
      id: "stage-1",
      title: "Fundamentos",
      description: "Bases y conceptos clave",
      status: "completed",
    },
    {
      id: "stage-2",
      title: "Álgebra esencial",
      description: "Ecuaciones y funciones",
      status: "completed",
    },
    {
      id: "stage-3",
      title: "Geometría",
      description: "Figuras y trigonometría",
      status: "available",
    },
    {
      id: "stage-4",
      title: "Precálculo",
      description: "Funciones avanzadas",
      status: "locked",
    },
    {
      id: "stage-5",
      title: "Cálculo",
      description: "Derivadas e integrales",
      status: "locked",
    },
  ],
};

export const useGoalsStore = create<GoalsState>()(
  persist(
    (set) => ({
      goals: [initialGoal],
      activeGoalId: initialGoal.id,

      createGoal: (input, select=true,demo=false) => {
        const id = (demo?"pearl-demo:":"")+crypto.randomUUID();

        const goal: Goal = {
          id,
          ...input,
          createdAt: new Date().toISOString(),
          stages: [],
        };

        set((state) => ({
          goals: [...state.goals, goal],
          activeGoalId: select?id:state.activeGoalId,
        }));

        return id;
      },

      selectGoal: (id) =>
        set((state) => ({
          activeGoalId: state.goals.some(
            (goal) => goal.id === id
          )
            ? id
            : state.activeGoalId,
        })),

      addStage: (goalId, title, description, binding) =>
        set((state) => ({
          goals: state.goals.map((goal) => {
            if (goal.id !== goalId) return goal;

            if(!title.trim()||title.length>120||goal.stages.length>=200) throw Error("Hito vacío, demasiado largo o límite de etapas alcanzado.");
            const checked=binding?validateRoadmapBinding(goal,useProjectsStore.getState().projects,binding):undefined;
            return {
              ...goal,
              stages: [
                ...goal.stages,
                {
                  id: crypto.randomUUID(),
                  title,
                  description,
                  status:
                    goal.stages.every(s=>s.status==="completed")
                      ? "available"
                      : "locked",
                  ...(checked?{deliveryBinding:checked}:{}),
                },
              ],
            };
          }),
        })),

      setStageBinding: (goalId,stageId,binding)=>set(state=>({goals:state.goals.map(goal=>{
        if(goal.id!==goalId)return goal;
        const stage=goal.stages.find(s=>s.id===stageId);
        const effective=resolveRoadmapStages(goal,useProjectsStore.getState().projects,useDevelopmentStore.getState().projects).find(s=>s.id===stageId);
        if(!stage||stage.status==="completed"||effective?.status==="completed")throw Error("No se modifica el criterio de un hito completado.");
        const checked=binding?validateRoadmapBinding(goal,useProjectsStore.getState().projects,binding,stageId):undefined;
        const stages=goal.stages.map(s=>s.id===stageId?{...s,deliveryBinding:checked}:s);
        if(!stages.some(s=>s.deliveryBinding)){let available=false;return {...goal,stages:stages.map(s=>{if(s.status==="completed")return s;const status=available?"locked":"available";available=true;return {...s,status};})};}
        return {...goal,stages};
      })})),

      completeStage: (goalId, stageId) =>
        set((state) => ({
          goals: state.goals.map((goal) => {
            if (goal.id !== goalId) return goal;

            const index = goal.stages.findIndex(
              (stage) => stage.id === stageId
            );

            const effective=resolveRoadmapStages(goal,useProjectsStore.getState().projects,useDevelopmentStore.getState().projects);
            if (
              index === -1 || goal.stages[index].deliveryBinding ||
              effective[index].status !== "available"
            ) {
              return goal;
            }

            return {
              ...goal,
              stages: goal.stages.map((stage, i) => {
                if (i === index) {
                  return {
                    ...stage,
                    status: "completed",
                    completedAt: new Date().toISOString(),
                  };
                }

                if (
                  i === index + 1 &&
                  stage.status === "locked"
                ) {
                  return {
                    ...stage,
                    status: "available",
                  };
                }

                return stage;
              }),
            };
          }),
        })),
    }),
    {
      name: "silvana-goals",
    }
  )
);
