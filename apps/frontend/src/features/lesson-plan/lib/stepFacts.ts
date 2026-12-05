import type { ContentBlock, LessonStepStructured } from "@calm/react";

export type StepFacts = {
  blocks: ContentBlock[];
  hasActivities: boolean;
  hasBlocks: boolean;
  hasContent: boolean;
  hasNarrative: boolean;
  hasStudents: boolean;
  hasTeacher: boolean;
  minutes: null | number | undefined;
  /** The step's own text, trimmed; empty when it has none. */
  narrative: string;
  /** What the students do, in the order the step runs. */
  students: string[];
  /** What the teacher does, in the order the step runs. */
  teacher: string[];
};

/** What a step holds, split the way the NERDC form prints it: teacher and student columns, then content. */
export function stepFactsOf(step: LessonStepStructured): StepFacts {
  const activities = step.activities ?? [];
  const teacher = activities.filter((a) => a.who === "teacher").map((a) => a.what);
  const students = activities.filter((a) => a.who === "student").map((a) => a.what);
  const narrative = step.content?.trim() ?? "";
  const blocks = step.blocks ?? [];
  const hasNarrative = narrative !== "";
  const hasBlocks = blocks.length > 0;
  return {
    minutes: step.duration_minutes ?? step.estimated_minutes,
    teacher,
    students,
    hasTeacher: teacher.length > 0,
    hasStudents: students.length > 0,
    hasActivities: teacher.length > 0 || students.length > 0,
    narrative,
    hasNarrative,
    blocks,
    hasBlocks,
    hasContent: hasNarrative || hasBlocks,
  };
}

/** A block's key: its id, or its position when it has none. */
export const blockKeyOf = (block: { id?: null | string }, at: number): string =>
  block.id?.length ? block.id : `block-${at}`;
