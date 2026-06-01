/**
 * Pure helpers for the student graded-assessment flow (no React).
 *
 * Grading and per-objective mastery now happen server-side; the client only needs
 * to know whether the student has answered every question before submitting.
 */

import type { AssessmentItem } from "@/features/student/types/capture";

/** Whether the student has selected a choice for every assessment item. */
export function allAnswered(
  items: AssessmentItem[],
  choices: Record<string, string | undefined>
): boolean {
  if (items.length === 0) {
    return false;
  }
  return items.every((item) => Boolean(choices[item.item_id]));
}
