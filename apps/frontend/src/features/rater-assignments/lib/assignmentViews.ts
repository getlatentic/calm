import type { RatedSet, RaterSchedule } from "@/features/study-ratings/types";

import type { AssignedRater, ExperimentAssignments, H2AssignmentSlot } from "../types";

export type LearnerRaterView =
  | { compared: RaterSchedule["compared_lessons"]; kind: "leftOut" }
  | { kind: "assigned"; slots: H2AssignmentSlot[] }
  | { kind: "compared"; sets: RatedSet[]; slots: H2AssignmentSlot[] }
  | { kind: "none" };

/** What an ended experiment shows for its learners' raters: the study's Part 2, a note that it left the lesson out, or the app's own assignments. */
export function resolveLearnerRaterView(
  schedule: RaterSchedule | undefined,
  assignments: ExperimentAssignments,
): LearnerRaterView {
  const sets = schedule?.sets ?? [];
  const part2 = sets.filter((set) => set.part === 2);
  if (part2.length > 0) {
    return { kind: "compared", sets: part2, slots: assignments.h2 };
  }
  if (sets.length > 0) {
    return { kind: "leftOut", compared: schedule?.compared_lessons ?? [] };
  }
  if (assignments.h2.length > 0) {
    return { kind: "assigned", slots: assignments.h2 };
  }
  return { kind: "none" };
}

export type AssignmentsPageView =
  | { assignments: ExperimentAssignments; kind: "ended" }
  | { assignments: ExperimentAssignments; kind: "open" }
  | { kind: "failed" }
  | { kind: "loading" };

export function resolveAssignmentsPageView(input: {
  assignments: ExperimentAssignments | undefined;
  isError: boolean;
  isLoading: boolean;
  lifecycleEnded: boolean;
}): AssignmentsPageView {
  if (input.isLoading) {
    return { kind: "loading" };
  }
  if (input.isError || !input.assignments) {
    return { kind: "failed" };
  }
  return { kind: input.lifecycleEnded ? "ended" : "open", assignments: input.assignments };
}

export type ClassNoteView = { kind: "assigned"; raters: AssignedRater[] } | { kind: "schedule"; sets: RatedSet[] };

/** What an ended experiment shows for its class notes' raters: the study's Part 1 schedule, or whoever the app assigned to the lesson. */
export function resolveClassNoteView(part1: RatedSet[], assignments: ExperimentAssignments): ClassNoteView {
  if (part1.length > 0) {
    return { kind: "schedule", sets: part1 };
  }
  return { kind: "assigned", raters: assignments.h1?.raters ?? [] };
}

export type RaterPickerMode = "atCapacity" | "everyoneAssigned" | "ready";

export function resolveRaterPickerMode(atCapacity: boolean, optionCount: number): RaterPickerMode {
  if (atCapacity) {
    return "atCapacity";
  }
  return optionCount === 0 ? "everyoneAssigned" : "ready";
}

/** The word that joins item `index` of `count` in a spoken list: none, a comma, or "and" before the last. */
export function listJoiner(index: number, count: number): string {
  if (index === 0) {
    return "";
  }
  return index === count - 1 ? " and " : ", ";
}
