import type { GazeSlot, SessionState } from "@calm/attention";

// @vitest-environment jsdom
import { fireEvent, render, screen } from "@testing-library/react";
import { expect, it, vi } from "vitest";

import { GazePanel } from "./GazePanel";

const slots = (count: number, slot: GazeSlot): GazeSlot[] => Array.from({ length: count }, () => slot);

function state(patch: Partial<SessionState> = {}, trail: GazeSlot[] = slots(30, "on")): SessionState {
  return {
    phase: "active",
    overlay: null,
    sectionId: "s1",
    sensor: { kind: "replay", consent: "granted", calibration: "valid" },
    probesShown: 0,
    gaze: null,
    trail,
    suggestions: [],
    ...patch,
  };
}

function panel(s: SessionState) {
  const handlers = {
    onOpenData: vi.fn(),
    onTurnOn: vi.fn(),
    onPause: vi.fn(),
    onResume: vi.fn(),
    onStop: vi.fn(),
    onShowCheckin: vi.fn(),
  };
  render(<GazePanel actions={handlers} gaze={{ state: s, dwellMs: 20_000, unseen: 0 }} />);
  return handlers;
}

it("can be paused and stopped with recorded gaze as well as with a camera", () => {
  const handlers = panel(state());
  fireEvent.click(screen.getByTestId("pause-helper"));
  fireEvent.click(screen.getByTestId("stop-helper"));
  expect(handlers.onPause).toHaveBeenCalledOnce();
  expect(handlers.onStop).toHaveBeenCalledOnce();
});

it("offers resume while paused, and says the camera is off", () => {
  const handlers = panel(state({ sensor: { kind: "camera", consent: "paused", calibration: "valid" } }));
  expect(screen.getByText("Focus support paused")).toBeTruthy();
  expect(screen.getByText("Camera off while paused")).toBeTruthy();
  expect(screen.getByTestId("pause-helper").textContent).toBe("Resume camera");
  fireEvent.click(screen.getByTestId("pause-helper"));
  expect(handlers.onResume).toHaveBeenCalledOnce();
});

it("shows the last half-minute with the seconds in each colour, leaving chat time and time before tracking uncounted", () => {
  panel(
    state({}, [...slots(6, "none"), ...slots(16, "on"), "neutral", "neutral", ...slots(4, "unknown"), "away", "away"]),
  );
  const trail = screen.getByTestId("gaze-trail").textContent;
  expect(trail).toContain("On the lesson 16 s");
  expect(trail).toContain("Looking away 2 s");
  expect(trail).toContain("Not sure 4 s");
  expect(screen.getByText("Looking away from the lesson")).toBeTruthy();
});

it("says when no face is in view, and counts that time as looking away", () => {
  panel(state({}, [...slots(20, "on"), "away", ...slots(9, "noface")]));
  expect(screen.getByText("No face in view")).toBeTruthy();
  expect(screen.getByTestId("gaze-trail").textContent).toContain("Looking away 10 s");
});

it("while a check-in waits, points to the chat and stops counting", () => {
  const handlers = panel(state({ overlay: { kind: "checkin", shownAtMs: 0 } }));
  expect(screen.getByText("Not counted while you answer.")).toBeTruthy();
  fireEvent.click(screen.getByTestId("checkin-cue"));
  expect(handlers.onShowCheckin).toHaveBeenCalledOnce();
});

it("when studying without it, says so and offers to turn it on", () => {
  const handlers = panel(state({ phase: "idle", trail: null }));
  expect(screen.getByText("Focus support off")).toBeTruthy();
  fireEvent.click(screen.getByTestId("turn-on-focus"));
  expect(handlers.onTurnOn).toHaveBeenCalledOnce();
  expect(screen.queryByTestId("pause-helper")).toBeNull();
});

it("once stopped, offers only the session data", () => {
  panel(state({ phase: "review" }));
  expect(screen.getByText("Focus support stopped")).toBeTruthy();
  expect(screen.queryByTestId("pause-helper")).toBeNull();
  expect(screen.queryByTestId("stop-helper")).toBeNull();
  expect(screen.getByTestId("open-session-data")).toBeTruthy();
});
