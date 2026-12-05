import type { DiagnosticItem } from "@calm/react";

/** The diagnostic seed/result payload carried by the revision thread. */
export type DiagnosticPayload = {
  items: DiagnosticItem[];
  plan_version_id: string;
};

/** One persisted revision turn on a diagnostic (instruction + what changed). */
export type DiagnosticRevisionTurn = {
  created_at: string;
  instruction: string;
  revision_turn_id: string;
  summary?: null | string;
  turn_number: number;
  validation_passed: boolean;
};

/** A diagnostic revision thread: turns + the current items (the chat seed). */
export type DiagnosticRevisionThread = {
  artefact_type: string;
  current_session_plan?: DiagnosticPayload | null;
  revision_thread_id: string;
  subject_id: string;
  turns: DiagnosticRevisionTurn[];
};

/** The result of submitting one turn: the new turn + the revised items. */
export type SubmitDiagnosticTurnResult = {
  result_version_id: string;
  session_plan: DiagnosticPayload;
  turn: DiagnosticRevisionTurn;
  validation_passed: boolean;
};
