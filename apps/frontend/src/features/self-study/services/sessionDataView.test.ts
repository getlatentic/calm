import type { AnySessionEvent, LessonManifest } from "@calm/attention";

import { expect, it } from "vitest";

import type { StoryStep } from "./sessionStory";

import { eventRows, numberedSteps, sessionDataView, stepLines } from "./sessionDataView";

const manifest = { actions: [] } as unknown as LessonManifest;
const event = (eventId: string, kind: string, tsMs: number) =>
  ({ eventId, kind, tsMs, payload: { thresholds: {} } }) as unknown as AnySessionEvent;

it("words the caveat by kind of gaze and starts the clock at session start", () => {
  const events = [event("1", "session_started", 5000)];
  const view = sessionDataView(events, manifest, true);
  expect(view.caveat.title).toBe("Recorded gaze");
  expect(view.origin).toBe(5000);
  expect(view.noCheckinsYet).toBe(true);
  expect(sessionDataView([], manifest, false).caveat.title).toBe("Webcam gaze is an estimate");
  expect(sessionDataView([], manifest, false).origin).toBe(0);
});

it("numbers steps from one and marks estimated lines", () => {
  const step = {
    title: "Observed",
    source: "sensor",
    lines: [
      { atMs: null, text: "a", estimate: true },
      { atMs: 0, text: "b" },
    ],
  } as StoryStep;
  expect(numberedSteps([step, step]).map((s) => s.number)).toEqual([1, 2]);
  expect(stepLines(step).map((line) => [line.time, line.tone])).toEqual([
    ["", "estimate"],
    [expect.any(String), "fact"],
  ]);
});

it("times each raw event from the origin", () => {
  const rows = eventRows([event("1", "session_started", 5000)], 5000);
  expect(rows).toHaveLength(1);
  expect(rows[0]?.id).toBe("1");
  expect(rows[0]?.text).toContain("session_started");
});
