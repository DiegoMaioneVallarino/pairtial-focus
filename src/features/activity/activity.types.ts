
export type ActivityCategory =
  | "learning"
  | "project"
  | "exercise"
  | "routine"
  | "other";

export interface ActivitySession {
  projectId?: string | null;
  id: string;
  goalId: string | null;
  title: string;
  category: ActivityCategory;
  startedAt: string;
  endedAt: string;
  durationSeconds: number;
  source: "timer" | "manual" | "sense";
}

export interface ActiveTimer {
  demo?: boolean;
  projectId?: string | null;
  targetMinutes?: number | null;
  title: string;
  goalId: string | null;
  category: ActivityCategory;
  startedAt: string;
  accumulatedSeconds: number;
  resumedAt: string | null;
}
