import type { DiagnosticItem } from "@calm/react";

/** The diagnostic seed/result payload carried by the revision thread. */
export type DiagnosticPayload = {
  plan_version_id: string;
  items: DiagnosticItem[];
};

/** One persisted revision turn on a diagnostic (instruction + what changed). */
export type DiagnosticRevisionTurn = {
  revision_turn_id: string;
  turn_number: number;
  instruction: string;
  summary?: string | null;
  validation_passed: boolean;
  created_at: string;
};

/** A diagnostic revision thread: turns + the current items (the chat seed). */
export type DiagnosticRevisionThread = {
  revision_thread_id: string;
  artefact_type: string;
  subject_id: string;
  current_session_plan?: DiagnosticPayload | null;
  turns: DiagnosticRevisionTurn[];
};

/** The result of submitting one turn: the new turn + the revised items. */
export type SubmitDiagnosticTurnResult = {
  turn: DiagnosticRevisionTurn;
  result_version_id: string;
  session_plan: DiagnosticPayload;
  validation_passed: boolean;
};
