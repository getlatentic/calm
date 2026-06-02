import { apiFetch } from "@/shared/api/client";

import { DiagnosticRevisionThread, SubmitDiagnosticTurnResult } from "../types";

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

/** Generate + persist the MCQ diagnostic for a lesson (idempotent; replaces items). */
export const generateDiagnostic = (
  planVersionId: string,
  itemCount = 2
): Promise<{ plan_version_id: string; items_written: number }> =>
  apiFetch(
    `/assessments/exit-assessment/${encodeURIComponent(planVersionId)}/generate?item_count=${itemCount}`,
    { method: "POST" }
  );
