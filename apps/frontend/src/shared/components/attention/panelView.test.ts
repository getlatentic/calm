import type { SessionState } from "@calm/attention";

import { describe, expect, it } from "vitest";

import { panelView } from "./panelView";

const state = (phase: string, kind: string, consent = "granted") =>
  ({ phase, sensor: { kind, consent } }) as unknown as SessionState;

describe("panelView", () => {
  it("offers set up before the session starts", () => {
    expect(panelView(state("idle", "none"))).toMatchObject({ showSetup: true, showFinish: false, showReview: false });
    expect(panelView(state("setup", "none")).showSetup).toBe(true);
  });

  it("shows the camera and lets it be paused while it is on", () => {
    const view = panelView(state("active", "camera"));
    expect(view).toMatchObject({ glyph: "camera", showPause: true, showFinish: true, status: "On · Camera on" });
  });

  it("shows the sprout and says so when the camera is paused", () => {
    const view = panelView(state("active", "camera", "paused"));
    expect(view).toMatchObject({ glyph: "sprout", paused: true, status: "On · Camera paused" });
  });

  it("says recorded gaze is not the camera and has nothing to pause", () => {
    expect(panelView(state("active", "replay"))).toMatchObject({
      status: "On · Recorded gaze, not your camera",
      showPause: false,
    });
  });

  it("offers the summary once the session has ended", () => {
    expect(panelView(state("review", "none"))).toMatchObject({
      showReview: true,
      showFinish: false,
      status: "This session has ended.",
    });
  });
});
