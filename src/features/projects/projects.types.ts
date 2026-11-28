
export type ProjectStatus =
  | "planning"
  | "active"
  | "paused"
  | "completed";

export interface Project {
  id: string;
  name: string;
  logoSvg?: string | null;
  description: string;
  color: string;
  status: ProjectStatus;
  goalId: string | null;
  dueDate: string | null;
  createdAt: string;
  completedAt: string | null;
}

export type CreateProjectInput = Pick<
  Project,
  "name" | "description" | "color" | "goalId" | "dueDate" | "logoSvg"
>;

export type UpdateProjectInput = Partial<
  Pick<
    Project,
    "name" | "description" | "color" | "logoSvg" | "status" | "goalId" | "dueDate"
  >
>;
