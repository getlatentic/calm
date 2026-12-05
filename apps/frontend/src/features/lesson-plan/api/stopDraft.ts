import { apiFetch } from "@/shared/api/client";

/** Stop the lesson's plan draft; whether one was under way. Nothing it wrote is saved. */
export const stopPlanDraft = (sessionId: string): Promise<{ stopped: boolean }> =>
  apiFetch<{ stopped: boolean }>(
    `/artefacts/lesson-plans/generate?${new URLSearchParams({ session_id: sessionId }).toString()}`,
    { method: "DELETE" },
  );
