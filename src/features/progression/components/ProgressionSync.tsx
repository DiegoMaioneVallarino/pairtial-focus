
import { useEffect } from "react";

import { useProgressionStore } from "../progression.store";

import { useTasksStore } from "../../tasks/tasks.store";
import { useHabitsStore } from "../../habits/habits.store";
import { useProjectsStore } from "../../projects/projects.store";
import { useDevelopmentStore } from "../../development/development.store";
import { useGoalsStore } from "../../goals/goals.store";
import { useActivityStore } from "../../activity/activity.store";
import { useAcademyStore } from "../../academy/academy.store";


import { useSenseStore } from "../../sense/sense.store";

export function ProgressionSync() {
  useEffect(() => {
    const sync = () => {
      useProgressionStore
        .getState()
        .syncProgression();
    };

   const unsubscribers = [
  useTasksStore.subscribe(sync),
  useHabitsStore.subscribe(sync),
  useProjectsStore.subscribe(sync),
  useGoalsStore.subscribe(sync),
  useDevelopmentStore.subscribe(sync),
  useActivityStore.subscribe(sync),
  useSenseStore.subscribe((state, previous) => { if (state.sessions !== previous.sessions || state.reports !== previous.reports) sync(); }),
  useAcademyStore.subscribe(sync),
];

    sync();

    return () => {
      unsubscribers.forEach((unsubscribe) =>
        unsubscribe()
      );
    };
  }, []);

  return null;
}
