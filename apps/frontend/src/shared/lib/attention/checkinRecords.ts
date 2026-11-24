import type { AnySessionEvent, SupportKind, ThoughtState } from "@calm/attention";

/** How a check-in began: the gaze trigger, the learner's own report, or a scheduled thought check. */
export type CheckinStart = "gaze" | "self" | "scheduled";

/** One finished check-in, as the learner answered it. */
export interface CheckinRecord {
  id: string;
  start: CheckinStart;
  atMs: number;
  thought: ThoughtState | null;
  noticed: boolean | null;
  outcome: { kind: "declined" } | { kind: "skipped" } | { kind: "chose"; support: SupportKind };
}

type Open = Omit<CheckinRecord, "outcome"> & { outcome: CheckinRecord["outcome"] | null };

function startOf(event: AnySessionEvent): CheckinStart | null {
  if (event.kind === "checkin_triggered") return "gaze";
  if (event.kind === "self_caught_drift") return "self";
  if (event.kind === "probe_shown" && event.origin === "random") return "scheduled";
  return null;
}

function outcomeOf(event: AnySessionEvent): CheckinRecord["outcome"] | null {
  if (event.kind === "checkin_dismissed") return { kind: "declined" };
  if (event.kind === "learner_response" && event.payload.choice === "continue_learning") return { kind: "declined" };
  if (event.kind === "probe_dismissed") return { kind: "skipped" };
  if (event.kind === "strategy_selected") return { kind: "chose", support: event.payload.support };
  return null;
}

/**
 * The check-ins of a session that have ended, oldest first, read from its event log. A check-in
 * still on screen is left out: it has no outcome yet.
 */
export function checkinRecords(events: readonly AnySessionEvent[]): CheckinRecord[] {
  const startedAt = events.find((event) => event.kind === "session_started")?.tsMs ?? 0;
  const done: CheckinRecord[] = [];
  let open: Open | null = null;
  for (const event of events) {
    const start = startOf(event);
    if (start !== null) {
      open = { id: event.eventId, start, atMs: event.tsMs - startedAt, thought: null, noticed: null, outcome: null };
      continue;
    }
    if (open === null) continue;
    if (event.kind === "thought_reported") open.thought = event.payload.state;
    if (event.kind === "awareness_reported") open.noticed = event.payload.priorAwareness;
    const outcome = outcomeOf(event);
    if (outcome !== null) {
      done.push({ ...open, outcome });
      open = null;
    }
  }
  return done;
}
