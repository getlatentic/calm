import type { GazeSlot, SessionState } from "@calm/attention";

import { expect, it } from "vitest";

import { gazePanelView, lookOf, pauseLabel, sourceOf } from "./gazePanelView";

function state(patch: Partial<SessionState> = {}, trail: GazeSlot[] | null = Array(30).fill("on")): SessionState {
  return {
    phase: "active",
    overlay: null,
    sectionId: "s1",
    sensor: { kind: "camera", consent: "granted", calibration: "valid" },
    probesShown: 0,
    gaze: null,
    trail,
    suggestions: [],
    ...patch,
  };
}

it("names what gaze is doing, with a pause taking priority over the last slot", () => {
  expect(lookOf(state(), "away").label).toBe("Looking away from the lesson");
  expect(lookOf(state({ sensor: { kind: "camera", consent: "paused", calibration: "valid" } }), "away").label).toBe(
    "Focus support paused",
  );
  expect(lookOf(state({ phase: "review" }), "on").label).toBe("Focus support stopped");
});

it("labels the source and the pause button", () => {
  expect(sourceOf(state())).toBe("Camera on");
  expect(sourceOf(state({ phase: "idle" }))).toBeNull();
  expect(pauseLabel(true, true)).toBe("Resume camera");
  expect(pauseLabel(false, false)).toBe("Pause");
});

it("shows the trail only while active and counts seconds", () => {
  const view = gazePanelView(state(), 2, 20_000);
  expect(view.trail?.onLessonSeconds).toBe(view.trail?.span);
  expect(view.trail?.note).toBe("Check-in offered after about 20 s looking away.");
  expect(view.controls?.dataLabel).toBe("Session data · 2 new ›");
  expect(gazePanelView(state({ phase: "idle" }, null), 0, 20_000).trail).toBeNull();
  expect(gazePanelView(state({ phase: "idle" }, null), 0, 20_000).controls).toBeNull();
});
