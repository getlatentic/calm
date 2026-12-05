import type { SessionState } from "@calm/attention";

import { expect, it } from "vitest";

import { tourStep, type TourStep } from "./tourStep";

function state(patch: Partial<SessionState> = {}): SessionState {
  return {
    phase: "active",
    overlay: null,
    sectionId: "s1",
    sensor: { kind: "replay", consent: "granted", calibration: "valid" },
    probesShown: 0,
    gaze: null,
    trail: null,
    suggestions: [],
    ...patch,
  };
}

const progress = (dismissed: TourStep[] = [], chatOpen = false, guided = true) => ({
  guided,
  dismissed: new Set(dismissed),
  chatOpen,
});

it("points to the panel once focus support is on, and only in the guided tour", () => {
  expect(tourStep(state(), progress())).toBe("panel");
  expect(tourStep(state(), progress([], false, false))).toBeNull();
  expect(tourStep(state({ phase: "idle" }), progress())).toBeNull();
});

it("points to a waiting check-in until the chat is opened or the tip is dismissed", () => {
  const waiting = state({ overlay: { kind: "checkin", shownAtMs: 0 } });
  expect(tourStep(waiting, progress(["panel"]))).toBe("checkin");
  expect(tourStep(waiting, progress(["panel"], true))).toBeNull();
  expect(tourStep(waiting, progress(["panel", "checkin"]))).toBeNull();
});

it("shows each tip once", () => {
  expect(tourStep(state(), progress(["panel"]))).toBeNull();
});
