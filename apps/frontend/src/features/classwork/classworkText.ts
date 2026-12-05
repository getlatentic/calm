import { nonEmpty } from "@/shared/lib/nonEmpty";

import type { ClassworkCoverage, ClassworkObjectiveCoverage, ManualClassworkContext } from "./api/manualClasswork";

const plural = (count: number): string => (count === 1 ? "" : "s");

export const itemCountText = (count: number): string => `${count} item${plural(count)}`;

const objectiveCountText = (count: number): string => `${count} objective${plural(count)}`;

/** What the saved report opens with: how many items, across how many objectives. */
export function coverageHeading(coverage: ClassworkCoverage): string {
  return `Saved — ${itemCountText(coverage.total_items)} across ${objectiveCountText(coverage.objectives.length)}`;
}

/** The warning for objectives no item is tagged to. */
export function gapsText(gaps: number): string {
  return `${gaps} objective${plural(gaps)} have no classwork — those objectives won't be diagnosed. Add items, or continue if that's intended.`;
}

/** How an objective is named in the report: its text, else its id. */
export function objectiveLabel(
  objectiveText: Map<string, null | string | undefined>,
  objective: ClassworkObjectiveCoverage,
): string {
  return objectiveText.get(objective.lesson_objective_id) ?? objective.lesson_objective_id;
}

/** The lesson's name: its subtopic, else its topic. */
export const lessonHeading = (lesson: ManualClassworkContext): null | string | undefined =>
  nonEmpty(lesson.subtopic) ?? lesson.topic;

/** The lesson's subject and topic, as one line. */
export function lessonSubline(lesson: ManualClassworkContext): string {
  return [lesson.subject, lesson.topic].filter(Boolean).join(" · ");
}

/** What the lesson summary says about its objectives. */
export const objectivesToTagText = (count: number): string => `${objectiveCountText(count)} to tag your items to.`;
