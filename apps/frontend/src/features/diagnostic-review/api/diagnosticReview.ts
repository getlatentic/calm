import { apiFetch } from "@/shared/api/client";

import { DiagnosticRevisionThread, PlanObjective, SubmitDiagnosticTurnResult } from "../types";

/** The objectives the lesson's plan sets, which each question is written against. */
export const getPlanObjectives = async (planVersionId: string): Promise<PlanObjective[]> => {
  const plan = await apiFetch<{ session_plan: { lesson_plan_objectives?: PlanObjective[] } }>(
    `/artefacts/lesson-plans/${encodeURIComponent(planVersionId)}`
  );
  return plan.session_plan.lesson_plan_objectives ?? [];
};

/** Get or create the diagnostic revision thread for a lesson, with its items seed. */
export const createDiagnosticThread = (
  planVersionId: string
): Promise<DiagnosticRevisionThread> =>
  apiFetch<DiagnosticRevisionThread>("/artefact-revisions/threads", {
    method: "POST",
    body: JSON.stringify({ artefact_type: "diagnostic", subject_id: planVersionId }),
  });

/** Submit a teacher instruction; returns the new turn + the revised items. */
export const submitDiagnosticTurn = (
  threadId: string,
  payload: { instruction: string }
): Promise<SubmitDiagnosticTurnResult> =>
  apiFetch<SubmitDiagnosticTurnResult>(`/artefact-revisions/threads/${threadId}/turns`, {
    method: "POST",
    body: JSON.stringify(payload),
  });

