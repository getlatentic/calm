import type { LessonNoteManifest, LessonStepStructured } from "@calm/react";

import type { ObjectiveStateRow } from "@/features/experiments/lib/learnerState";
import type { LearnerClasswork } from "@/features/study-classwork/types";
import type { ComparativeJudgement, CriterionScore } from "@/features/study-ratings/types";

import type { LessonObjective } from "./objectives";

type Activity = NonNullable<LessonStepStructured["activities"]>[number];

export type TaughtStepRow = {
  activities: Activity[];
  body: string;
  content: string | undefined;
  hasActivities: boolean;
  hasBody: boolean;
  id: string;
  title: string;
};

export type TaughtView = {
  hasQuestions: boolean;
  hasTarget: boolean;
  steps: TaughtStepRow[];
  target: string;
};

/** What the teacher taught for an objective: its curriculum target, each step with its activities and note, and whether questions were set. */
export function taughtView(objective: LessonObjective, note: LessonNoteManifest | undefined): TaughtView {
  const bodies = new Map((note?.sections ?? []).map((section) => [section.step_id, section.body]));
  return {
    target: objective.curriculumTarget ?? "",
    hasTarget: Boolean(objective.curriculumTarget),
    steps: objective.steps.map((step) => {
      const activities = step.activities ?? [];
      const body = bodies.get(step.step_id) ?? "";
      return {
        id: step.step_id,
        title: step.title,
        content: step.content,
        activities,
        hasActivities: activities.length > 0,
        body,
        hasBody: Boolean(body),
      };
    }),
    hasQuestions: objective.questions.length > 0,
  };
}

export type ObjectiveSection = { objective: LessonObjective; ordinal: number; title: string; };

/** Each objective with its position in the list and the heading it is shown under. */
export function objectiveSections(objectives: readonly LessonObjective[]): ObjectiveSection[] {
  return objectives.map((objective, index) => ({
    objective,
    ordinal: index + 1,
    title: `${index + 1}. ${objective.text}`,
  }));
}

export const scoresFor = (scores: readonly CriterionScore[], objectiveId: string): CriterionScore[] =>
  scores.filter((score) => score.lesson_objective_id === objectiveId);

export const judgementsFor = (judgements: readonly ComparativeJudgement[], objectiveId: string): ComparativeJudgement[] =>
  judgements.filter((judgement) => judgement.lesson_objective_id === objectiveId);

const capitalised = (text: null | string | undefined) => (text ? `${text[0].toUpperCase()}${text.slice(1)}` : null);

/** The band and mastery of one objective, as one line; null when neither is known. */
export function stateAside(state: ObjectiveStateRow | undefined): null | string {
  return [capitalised(state?.band), state?.mastery].filter(Boolean).join(" · ") || null;
}

export function classworkSummary(classwork: LearnerClasswork, objectiveId: string): string {
  const count = classwork.questions.filter((question) => question.lesson_objective_id === objectiveId).length;
  return `The learner's class work · ${count} ${count === 1 ? "question" : "questions"}`;
}

export const comparedSummary = (compared: number, total: number): string =>
  `Compared on ${compared} of ${total} objectives, those with marked class work`;
