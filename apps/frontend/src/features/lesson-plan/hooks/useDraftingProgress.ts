import type { ProgressLine } from "@/features/content-chat/useProgressLines";

import { useProgress } from "@/features/content-chat/useProgressLines";

/** What of the plan is written so far. */
export type PlanOutline = {
  objectives: string[];
  steps: { minutes: null | number; title: string; }[];
  total: number;
  written: number;
};

/**
 * What the agent drafting a lesson's plan is doing, and the plan as written so far, read now and
 * then while `running`. Empty when nothing is running, so a finished run's lines are never shown
 * against the next.
 */
export function useDraftingProgress(
  sessionId: null | string | undefined,
  running: boolean,
): { lines: ProgressLine[]; outline: null | PlanOutline } {
  const { lines, extra } = useProgress<{ outline: null | PlanOutline }>(
    sessionId ? "/artefacts/lesson-plans/drafting-progress" : null,
    { session_id: sessionId ?? "" },
    running,
  );
  return { lines, outline: extra?.outline ?? null };
}
