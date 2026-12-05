import type { AnySessionEvent, LessonManifest } from "@calm/attention";

import { describe, expect, it } from "vitest";

import { clock, sessionStory } from "./sessionStory";

let n = 0;
function event(kind: AnySessionEvent["kind"], tsMs: number, payload: object = {}, extra: object = {}): AnySessionEvent {
  n += 1;
  return { eventId: `e${n}`, sessionId: "s", tsMs, objectiveId: "o", kind, payload, ...extra } as AnySessionEvent;
}

const manifest = {
  sections: [
    { id: "s1", title: "One", minutes: 1 },
    { id: "s2", title: "Two", minutes: 1 },
    { id: "s3", title: "Three", minutes: 1 },
  ],
  actions: [
    {
      id: "worked-example",
      kind: "worked_example",
      label: "A worked example",
      sectionId: "s3",
      approvedVersion: "v",
      status: "approved",
    },
  ],
} as unknown as LessonManifest;

const features = { windowMs: 20_000, sampleCount: 400, validProportion: 1, outsideProportion: 0.95, quality: "valid" };

describe("sessionStory", () => {
  it("tells a gaze check-in from the window that started it to what the learner said afterwards", () => {
    const selected = event("strategy_selected", 46_000, {
      support: "worked_example",
      actionId: "worked-example",
      recommended: false,
    });
    const enacted = event("strategy_enacted", 80_000, {
      support: "worked_example",
      actionId: "worked-example",
      selectedEventId: selected.eventId,
    });
    const story = sessionStory(
      [
        event("session_started", 0, { thresholds: { offContentDwellMs: 20_000, minOutsideProportion: 0.9 } }),
        event("checkin_considered", 38_000, {
          features,
          outcome: "trigger",
          decider: { id: "heuristic-0.1", score: null },
        }),
        event("checkin_triggered", 38_000, { features }),
        event("learner_response", 40_000, { to: "checkin", choice: "check_in" }),
        event("thought_reported", 41_000, { state: "task_unrelated" }),
        event("awareness_reported", 44_000, { priorAwareness: false }),
        selected,
        enacted,
        event("reflection", 82_000, { helped: "yes", text: null, refersToEventId: enacted.eventId }),
        event("gaze_window_observed", 90_000, { ...features, outsideProportion: 0.9 }),
        event("gaze_window_observed", 112_000, { ...features, outsideProportion: 0.1 }),
      ],
      manifest,
      true,
    ).at(0);
    expect(story?.steps.map((step) => step.title)).toEqual([
      "Observed",
      "Decided",
      "Reflected",
      "Chose and acted",
      "Afterwards",
    ]);
    const text = story?.steps.flatMap((step) => step.lines.map((line) => line.text));
    expect(text).toEqual([
      "Away from the lesson for 95% of the last 20 s",
      "Recorded gaze · 100% of the window tracked",
      "Away for at least 90% of 20 s with tracking good enough, so a check-in was offered",
      "You chose to check in",
      "Thinking about: something unrelated",
      "Had noticed: no",
      "Chose: a worked example (section 3)",
      "Worked through it",
      "Said it helped: yes (your own report)",
      "On the lesson for 90% of the 20 s after (recorded gaze)",
    ]);
  });

  it("names the learner's own model when it, not the rule, offered the check-in", () => {
    const story = sessionStory(
      [
        event("session_started", 0, { thresholds: {} }),
        event("checkin_considered", 30_000, {
          features,
          outcome: "trigger",
          decider: { id: "adaptive-0.1+4labels", score: 0.72 },
        }),
        event("checkin_triggered", 30_000, { features }),
        event("checkin_dismissed", 75_000, { reason: "timeout" }),
      ],
      manifest,
      false,
    ).at(0);
    const decided = story?.steps.find((step) => step.title === "Decided");
    expect(decided?.lines.map((line) => line.text)).toEqual([
      "The model fitted to your own answers scored 72%, above 50%, so a check-in was offered",
      "Nobody answered, so it closed itself",
    ]);
  });

  it("tells a learner's own request for help without any sensor step", () => {
    const story = sessionStory(
      [event("session_started", 0, { thresholds: {} }), event("self_caught_drift", 9_000)],
      manifest,
      false,
    ).at(0);
    expect(story?.steps).toEqual([
      { title: "Observed", source: "learner", lines: [{ atMs: 9_000, text: "You asked for help to refocus" }] },
    ]);
  });

  it("writes session time as minutes and seconds", () => {
    expect(clock(38_400)).toBe("0:38");
    expect(clock(112_000)).toBe("1:52");
  });
});
