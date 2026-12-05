import type { ReviewNoteSection } from "@calm/react";

import { sectionPreview } from "./sectionPreview";

export type OutlineItem = { id: string; number: number; preview: null | string; title: string };

/** One row per section for the start screen: its number, its title and what it is about. */
export function lessonOutline(steps: readonly ReviewNoteSection[]): OutlineItem[] {
  return steps.map((step, index) => ({
    id: step.step_id,
    number: index + 1,
    title: step.title ?? `Section ${index + 1}`,
    preview: sectionPreview(step),
  }));
}
