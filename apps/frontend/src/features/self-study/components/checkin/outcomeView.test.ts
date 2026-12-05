import { expect, it } from "vitest";

import type { CheckinRecord } from "@/shared/lib/attention/checkinRecords";

import { outcomeView } from "./outcomeView";

const record = (outcome: CheckinRecord["outcome"]): CheckinRecord => ({
  id: "1",
  start: "gaze",
  atMs: 0,
  logIndex: 0,
  sectionId: null,
  thought: "task_related",
  noticed: null,
  outcome,
});
const chose = (helped: "no" | "somewhat" | "yes" | null) =>
  record({ kind: "chose", support: "hint", actionId: null, selectedEventId: "e", helped });

it("keeps a declined or skipped check-in to one line", () => {
  expect(outcomeView(record({ kind: "declined" }), 2, null, false)).toEqual({
    kind: "closed",
    text: "Check-in 2 · you said not now",
  });
  expect(outcomeView(record({ kind: "skipped" }), 2, null, false)).toEqual({
    kind: "closed",
    text: "Check-in 2 · skipped",
  });
});

it("shows a chosen support still being worked through as in progress", () => {
  const view = outcomeView(chose(null), 1, "section 2", true);
  expect(view.kind).toBe("underway");
  expect(view.kind === "underway" && view.label).toBe("Check-in 1 · in progress");
});

it("summarises a finished check-in with a closing line by how it helped", () => {
  const yes = outcomeView(chose("yes"), 1, null, false);
  expect(yes.kind === "done" && yes.closing).toBe("You found something that helped. Carry on when you’re ready.");
  expect(yes.kind === "done" && yes.rows.at(-1)).toEqual(["You said", "It helped"]);
  const no = outcomeView(chose("no"), 1, null, false);
  expect(no.kind === "done" && no.closing).toContain("Help me refocus");
  const unanswered = outcomeView(chose(null), 1, null, false);
  expect(unanswered.kind === "done" && [unanswered.closing, unanswered.rows.length]).toEqual([null, 2]);
});
