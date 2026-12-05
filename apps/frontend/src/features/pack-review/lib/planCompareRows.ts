import type { ContentBlock } from "@calm/react";

import { firstText } from "@/shared/lib/firstText";

import type { ReviewLessonPlan } from "../api/lessonPlan";

const ROLE_LABEL: Record<string, string> = {
  intro: "Introduction",
  core: "Core teaching",
  evaluation: "Evaluation",
};

type CompareBlock = { block: ContentBlock; key: string; };

type CompareStep = {
  blocks: CompareBlock[];
  hasBlocks: boolean;
  key: number;
  kind: string;
  title: string;
};

export type CompareView = {
  hasObjectives: boolean;
  objectives: string[];
  steps: CompareStep[];
  title: string;
};

/** What the comparison draws: the plan's title, its objectives, and each step named and keyed. */
export function compareViewOf(plan: ReviewLessonPlan): CompareView {
  const objectives = plan.lesson_plan_objectives.map((o) => o.objective_text);
  return {
    title: firstText(plan.subtopic, plan.topic) ?? "Lesson plan",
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
