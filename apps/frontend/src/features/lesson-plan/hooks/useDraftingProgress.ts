import { useProgressLines } from "@/features/content-chat/useProgressLines";
import type { ProgressLine } from "@/features/content-chat/useProgressLines";

/**
 * What the agent drafting a lesson's plan is doing, read now and then while `running`. Empty
 * when nothing is running, so a finished run's lines are never shown against the next.
 */
export function useDraftingProgress(
  sessionId: string | null | undefined,
  running: boolean,
): ProgressLine[] {
  return useProgressLines(
    sessionId ? "/artefacts/lesson-plans/drafting-progress" : null,
    { session_id: sessionId ?? "" },
    running,
  );
}
