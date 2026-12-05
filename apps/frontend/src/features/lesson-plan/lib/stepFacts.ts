import type { ContentBlock, LessonStepStructured } from "@calm/react";

export type StepFacts = {
  minutes: number | null | undefined;
  /** What the teacher does, in the order the step runs. */
  teacher: string[];
  /** What the students do, in the order the step runs. */
  students: string[];
  hasTeacher: boolean;
  hasStudents: boolean;
  hasActivities: boolean;
  /** The step's own text, trimmed; empty when it has none. */
  narrative: string;
  hasNarrative: boolean;
  blocks: ContentBlock[];
  hasBlocks: boolean;
  hasContent: boolean;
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
export const blockKeyOf = (block: { id?: string | null }, at: number): string =>
  block.id || `block-${at}`;
