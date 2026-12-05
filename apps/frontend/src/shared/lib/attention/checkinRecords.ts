import type { AnySessionEvent, SupportKind, ThoughtState } from "@calm/attention";

/** How a check-in began: the gaze trigger, the learner's own report, or a scheduled thought check. */
export type CheckinStart = "gaze" | "scheduled" | "self";

/** What the learner said when asked whether the support they chose helped. */
export type Helped = "no" | "somewhat" | "yes";

/** How a check-in ended: declined, skipped, or with a support chosen (and later, maybe, rated). */
type CheckinOutcome =
  | { actionId: null | string; helped: Helped | null; kind: "chose"; selectedEventId: string; support: SupportKind }
  | { kind: "declined" }
  | { kind: "skipped" };

/** One check-in, as the learner answered it. */
export type CheckinRecord = {
  /** When it began, from the start of the session. */
  atMs: number;
  id: string;
  /** Where its first event sits in the log, to place it among other things that happened. */
  logIndex: number;
  noticed: boolean | null;
  outcome: CheckinOutcome;
  /** The section on screen when it began. */
  sectionId: null | string;
  start: CheckinStart;
  thought: null | ThoughtState;
};

/** A check-in still under way: what has been answered so far. */
export type OpenCheckin = Omit<CheckinRecord, "outcome">;

function startOf(event: AnySessionEvent): CheckinStart | null {
  if (event.kind === "checkin_triggered") {
    return "gaze";
  }
  if (event.kind === "self_caught_drift") {
    return "self";
  }
  if (event.kind === "probe_shown" && event.origin === "random") {
    return "scheduled";
  }
  return null;
}

function outcomeOf(event: AnySessionEvent): CheckinOutcome | null {
  if (event.kind === "checkin_dismissed") {
    return { kind: "declined" };
  }
  if (event.kind === "learner_response" && event.payload.choice === "continue_learning") {
    return { kind: "declined" };
  }
  if (event.kind === "probe_dismissed") {
    return { kind: "skipped" };
  }
  if (event.kind === "strategy_selected") {
    return {
      kind: "chose",
      support: event.payload.support,
      actionId: event.payload.actionId,
      selectedEventId: event.eventId,
      helped: null,
    };
  }
  return null;
}

class CheckinReader {
  readonly done: CheckinRecord[] = [];

  open: null | OpenCheckin = null;

  private readonly bySelected = new Map<string, number>();

  private readonly selectedOfEnacted = new Map<string, string>();

  constructor(private readonly startedAt: number) {}

  read(event: AnySessionEvent, logIndex: number): void {
    if (event.kind === "strategy_enacted") {
      this.selectedOfEnacted.set(event.eventId, event.payload.selectedEventId);
    }
    this.rateChoice(event);
    const start = startOf(event);
    if (start === null) {
      this.advance(event);
      return;
    }
    this.open = {
      id: event.eventId,
      start,
      atMs: event.tsMs - this.startedAt,
      logIndex,
      sectionId: event.sectionId ?? null,
      thought: null,
      noticed: null,
    };
  }

  private advance(event: AnySessionEvent): void {
    if (this.open === null) {
      return;
    }
    if (event.kind === "thought_reported") {
      this.open.thought = event.payload.state;
    }
    if (event.kind === "awareness_reported") {
      this.open.noticed = event.payload.priorAwareness;
    }
    const outcome = outcomeOf(event);
    if (outcome === null) {
      return;
    }
    if (outcome.kind === "chose") {
      this.bySelected.set(outcome.selectedEventId, this.done.length);
    }
    this.done.push({ ...this.open, outcome });
    this.open = null;
  }

  private rateChoice(event: AnySessionEvent): void {
    if (event.kind !== "reflection" || event.payload.refersToEventId === null) {
      return;
    }
    const index = this.bySelected.get(this.selectedOfEnacted.get(event.payload.refersToEventId) ?? "");
    const record = index === undefined ? undefined : this.done[index];
    if (record?.outcome.kind === "chose") {
      record.outcome = { ...record.outcome, helped: event.payload.helped };
    }
  }
}

/**
 * Reads a session's event log into its check-ins: the finished ones, oldest first, and the one
 * still on screen, if any. A later "did it help?" answer is attached to the check-in it rates.
 */
export function readCheckins(events: readonly AnySessionEvent[]): { done: CheckinRecord[]; open: null | OpenCheckin } {
  const reader = new CheckinReader(events.find((event) => event.kind === "session_started")?.tsMs ?? 0);
  events.forEach((event, logIndex) => reader.read(event, logIndex));
  return { done: reader.done, open: reader.open };
}
