import type { InvestigationDetail } from "@/features/experiments/lib/experiments";

import type { LessonDesign, StudyDesign } from "./studyData";

import { type LessonRow, lessonRows } from "./lessonRows";

/** What the design step draws: a placeholder until the design arrives, then its scope, parts and lesson rows. */
export type DesignView =
  { kind: "loading" } | { kind: "ready"; parts: [string, string][]; rows: LessonRow[]; scope: [number, string][] };

const span = (conditions: string[]) =>
  conditions.length > 1 ? `${conditions[0]}–${conditions[conditions.length - 1]}` : conditions[0];

export function resolveDesignView(investigation: InvestigationDetail, design: StudyDesign | undefined): DesignView {
  if (!design) {
    return { kind: "loading" };
  }
  const title = new Map(
    investigation.experiments.map((each) => [each.experiment_id, each.lesson_title ?? each.experiment_code]),
  );
  const total = (count: (lesson: LessonDesign) => number) =>
    design.lessons.reduce((sum, lesson) => sum + count(lesson), 0);
  const inPart2 = design.lessons.filter((lesson) => lesson.learners > 0).length;
  return {
    kind: "ready",
    rows: lessonRows(design.lessons, title),
    scope: [
      [design.lessons.length, "lessons"],
      [total((lesson) => lesson.objectives), "objectives"],
      [total((lesson) => lesson.class_notes), "class notes"],
      [total((lesson) => lesson.learners), "Part 2 cases"],
      [design.raters, "raters"],
    ],
    parts: [
      [
        "Part 1 · H1",
        `Each lesson's class note written under ${span(design.conditions)}, ${design.draws} draws each; every note scored objective by objective.`,
      ],
      [
        "Part 2 · H2",
        `In ${inPart2} lessons, each learner's personalised note (P1) set blind beside the class note (P0); raters chose the better.`,
      ],
    ],
  };
}
