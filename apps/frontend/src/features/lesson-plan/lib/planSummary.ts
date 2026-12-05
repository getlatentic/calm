import type { LessonStepStructured } from "@calm/react";

export type TimelineSegment = {
  minutes: null | number;
  number: number;
  /** The step's share of the lesson, in percent, for the width of its segment. */
  share: number;
  stepId: string;
  title: string;
};

const minutesOf = (step: LessonStepStructured): null | number =>
  step.duration_minutes ?? step.estimated_minutes ?? null;

export const totalMinutes = (steps: LessonStepStructured[]): number =>
  steps.reduce((sum, step) => sum + (minutesOf(step) ?? 0), 0);

/** One segment per step, as wide as the step is long; equal widths when no step has a length. */
export function timelineOf(steps: LessonStepStructured[]): TimelineSegment[] {
  const total = totalMinutes(steps);
  return steps.map((step, at) => ({
    stepId: step.step_id,
    number: at + 1,
    title: step.title,
    minutes: minutesOf(step),
    share:
      total > 0 ? ((minutesOf(step) ?? 0) / total) * 100 : 100 / steps.length,
  }));
}

/** "SS1 · Mathematics · First Term, week 1 · 4 steps · 50 minutes". */
export function planSubtitle(plan: {
  grade?: string;
  steps: LessonStepStructured[];
  subject?: string;
  term?: string;
  week?: null | number;
}): string {
  const termAndWeek = [
    plan.term,
    plan.week == null ? null : `week ${plan.week}`,
  ]
    .filter(Boolean)
    .join(", ");
  const minutes = totalMinutes(plan.steps);
  return [
    plan.grade,
    plan.subject,
    termAndWeek || null,
    `${plan.steps.length} ${plan.steps.length === 1 ? "step" : "steps"}`,
    minutes > 0 ? `${minutes} minutes` : null,
  ]
    .filter(Boolean)
    .join(" · ");
}
