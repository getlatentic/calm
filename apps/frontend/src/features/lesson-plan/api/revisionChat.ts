import { apiFetch } from "@/shared/api/client";

/** A part of the artefact the teacher highlighted (all anchors optional). */
export type RevisionHighlight = {
  step_id?: string;
  block_id?: string;
  lesson_objective_id?: string;
  selected_text: string;
};

/** One persisted revision turn (instruction + the version it produced). */
export type RevisionTurn = {
  revision_turn_id: string;
  turn_number: number;
  instruction: string;
  highlight?: RevisionHighlight | null;
  base_version_id?: string | null;
  result_version_id?: string | null;
  summary?: string | null;
  validation_passed: boolean;
  created_at: string;
};

/** A revision thread: its turns + the current artefact (the chat seed). */
export type RevisionThread = {
  revision_thread_id: string;
  artefact_type: string;
  subject_id: string;
  current_version_id?: string | null;
  current_session_plan?: Record<string, unknown> | null;
  turns: RevisionTurn[];
};

/** The result of submitting one turn: the new turn + the revised artefact. */
export type SubmitTurnResult = {
  turn: RevisionTurn;
  result_version_id: string;
  session_plan: Record<string, unknown>;
  validation_passed: boolean;
};

/** Get or create the lesson-plan revision thread for a plan, with its seed + turns. */
export const createRevisionThread = (planId: string): Promise<RevisionThread> =>
  apiFetch<RevisionThread>("/artefact-revisions/threads", {
    method: "POST",
    body: JSON.stringify({ artefact_type: "lesson_plan", subject_id: planId }),
  });

/** Fetch a revision thread by id (turns + current artefact). */
export const getRevisionThread = (threadId: string): Promise<RevisionThread> =>
  apiFetch<RevisionThread>(`/artefact-revisions/threads/${threadId}`);

/** Submit a teacher instruction (+ optional highlight); returns the revised plan. */
export const submitRevisionTurn = (
  threadId: string,
  payload: { instruction: string; highlight?: RevisionHighlight | null }
): Promise<SubmitTurnResult> =>
  apiFetch<SubmitTurnResult>(`/artefact-revisions/threads/${threadId}/turns`, {
    method: "POST",
    body: JSON.stringify(payload),
  });
