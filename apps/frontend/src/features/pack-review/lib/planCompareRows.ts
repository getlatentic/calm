import type { ContentBlock } from "@calm/react";

import type { ReviewLessonPlan } from "../api/lessonPlan";

const ROLE_LABEL: Record<string, string> = {
  intro: "Introduction",
  core: "Core teaching",
  evaluation: "Evaluation",
};

export type CompareBlock = { key: string; block: ContentBlock };

export type CompareStep = {
  key: number;
  kind: string;
  title: string;
  blocks: CompareBlock[];
  hasBlocks: boolean;
};

export type CompareView = {
  title: string;
  objectives: string[];
  hasObjectives: boolean;
  steps: CompareStep[];
};

/** What the comparison draws: the plan's title, its objectives, and each step named and keyed. */
export function compareViewOf(plan: ReviewLessonPlan): CompareView {
  const objectives = plan.lesson_plan_objectives.map((o) => o.objective_text);
  return {
    title: plan.subtopic || plan.topic || "Lesson plan",
    objectives: objectives as string[],
    hasObjectives: objectives.length > 0,
    steps: plan.steps.map((step, index) => ({
      key: index,
      kind: ROLE_LABEL[step.step_role ?? step.step_kind ?? ""] ?? `Step ${index + 1}`,
      title: step.title ?? "Untitled step",
      blocks: step.blocks.map((block, blockIndex) => ({
        key: block.id ?? `${index}-${blockIndex}`,
        block,
      })),
      hasBlocks: step.blocks.length > 0,
    })),
  };
}
