import { useMemo } from "react";
import { useActivityStore } from "../activity/activity.store";
import type { ActivitySession } from "../activity/activity.types";
import { useSenseStore } from "../sense/sense.store";
import { usePlannerStore } from "../planner/planner.store";
import { useTasksStore } from "../tasks/tasks.store";
import { useHabitsStore } from "../habits/habits.store";
import { useAcademyStore } from "../academy/academy.store";
import { useCalendarStore } from "../calendar/calendar.store";
import { useProjectsStore } from "../projects/projects.store";

export interface LedgerEntry extends ActivitySession {
  projectId?: string | null;
  blockId?: string;
  activityId?: string;
  outcome?: string;
}

export function getLedgerEntries(): LedgerEntry[] {
  const sense = useSenseStore.getState();
  const blocks = usePlannerStore.getState().blocks;
  const tasks = useTasksStore.getState().tasks;
  const habits = useHabitsStore.getState().habits;
  const courses = useAcademyStore.getState().courses;
  const events = useCalendarStore.getState().events;
  const projects = useProjectsStore.getState().projects;
  const entries: LedgerEntry[] = [...useActivityStore.getState().sessions];
  for (const session of sense.sessions) {
    if (session.status !== "completed" || !session.endedAt) continue;
    const durationSeconds = Math.round(session.effectiveMinutes * 60);
    if (!Number.isFinite(durationSeconds) || durationSeconds <= 0) continue;
    const block = blocks.find(b => b.id === session.blockId);
    const task = block?.source === "task" ? tasks.find(t => t.id === block.sourceId) : undefined;
    const habit = block?.source === "habit" ? habits.find(h => h.id === block.sourceId) : undefined;
    const course = block?.source === "academy" ? courses.find(c => c.units.some(u => u.lessons.some(l => l.id === block.sourceId))) : undefined;
    const event = block?.source === "calendar" ? events.find(e => e.id === block.sourceId) : undefined;
    const project = projects.find(p => p.id === task?.projectId);
    entries.push({ id: `sense:${session.id}`, title: session.title, source: "sense", startedAt: session.startedAt, endedAt: session.endedAt, durationSeconds,
      goalId: task?.goalId ?? project?.goalId ?? habit?.goalId ?? course?.goalId ?? event?.goalId ?? null,
      category: course ? "learning" : project ? "project" : habit ? "routine" : event && event.category !== "finance" ? event.category : "other",
      projectId: task?.projectId, blockId: session.blockId, activityId: session.activityId,
      outcome: sense.reports.find(r => r.sessionId === session.id)?.outcome });
  }
  return entries.sort((a,b) => b.endedAt.localeCompare(a.endedAt));
}

export function useLedgerEntries(): LedgerEntry[] {
  const legacy = useActivityStore(s => s.sessions);
  const sessions = useSenseStore(s => s.sessions);
  const reports = useSenseStore(s => s.reports);
  const blocks = usePlannerStore(s => s.blocks);
  const tasks = useTasksStore(s => s.tasks);
  const habits = useHabitsStore(s => s.habits);
  const courses = useAcademyStore(s => s.courses);
  const events = useCalendarStore(s => s.events);
  const projects = useProjectsStore(s => s.projects);
  return useMemo(getLedgerEntries, [legacy, sessions, reports, blocks, tasks, habits, courses, events, projects]);
}
