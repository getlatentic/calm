import type { AnySessionEvent } from "@calm/attention";
import { describe, expect, it } from "vitest";

import { checkinRecords } from "./checkinRecords";

let n = 0;
function event(kind: AnySessionEvent["kind"], tsMs: number, payload: object = {}, origin?: string): AnySessionEvent {
  n += 1;
  return { eventId: `e${n}`, sessionId: "s", tsMs, objectiveId: "o", kind, payload, ...(origin ? { origin } : {}) } as AnySessionEvent;
}

describe("checkinRecords", () => {
  it("records a gaze check-in through the thought, the awareness and the chosen support", () => {
    const records = checkinRecords([
      event("session_started", 1_000),
      event("checkin_triggered", 39_000),
      event("learner_response", 41_000, { to: "checkin", choice: "check_in" }),
      event("probe_shown", 41_000, {}, "detector_triggered"),
      event("thought_reported", 44_000, { state: "task_unrelated" }),
      event("awareness_reported", 46_000, { priorAwareness: false }),
      event("strategy_selected", 48_000, { support: "reread_section", actionId: null, recommended: true }),
    ]);
    expect(records).toEqual([
      expect.objectContaining({ start: "gaze", atMs: 38_000, thought: "task_unrelated", noticed: false, outcome: { kind: "chose", support: "reread_section" } }),
    ]);
  });

  it("keeps a declined check-in and a skipped thought check, and leaves out one still on screen", () => {
    const records = checkinRecords([
      event("session_started", 0),
      event("checkin_triggered", 10_000),
      event("checkin_dismissed", 12_000, { reason: "not_now" }),
      event("probe_shown", 60_000, {}, "random"),
      event("probe_dismissed", 62_000),
      event("self_caught_drift", 90_000),
      event("thought_reported", 92_000, { state: "unsure" }),
    ]);
    expect(records.map((record) => [record.start, record.outcome.kind])).toEqual([
      ["gaze", "declined"],
      ["scheduled", "skipped"],
    ]);
  });
});
