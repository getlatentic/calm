// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import type { GazeSlot, SessionState } from "@calm/attention";
import { afterEach, expect, it, vi } from "vitest";

import { GazePanel } from "./GazePanel";

afterEach(cleanup);

function state(patch: Partial<SessionState> = {}, trail: GazeSlot[] = Array(30).fill("on")): SessionState {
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
  const handlers = { onOpenData: vi.fn(), onTurnOn: vi.fn(), onPause: vi.fn(), onResume: vi.fn(), onStop: vi.fn() };
  render(<GazePanel state={s} dwellMs={20_000} unseen={0} {...handlers} />);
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
  expect(screen.getByText("Helper paused")).toBeTruthy();
  expect(screen.getByText("Camera off while paused")).toBeTruthy();
  fireEvent.click(screen.getByTestId("pause-helper"));
  expect(handlers.onResume).toHaveBeenCalledOnce();
});

it("tells gaze on the chat apart from gaze it cannot judge", () => {
  panel(state({}, [...Array(29).fill("on"), "neutral"]));
  expect(screen.getByText("Looking at the chat")).toBeTruthy();
  expect(screen.getByText("Pale blue: on the chat (not counted)")).toBeTruthy();
  expect(screen.getByText("Grey: can’t tell")).toBeTruthy();
});

it("once stopped, offers only the session data", () => {
  panel(state({ phase: "review" }));
  expect(screen.getByText("Attention helper stopped")).toBeTruthy();
  expect(screen.queryByTestId("pause-helper")).toBeNull();
  expect(screen.queryByTestId("stop-helper")).toBeNull();
  expect(screen.getByTestId("open-session-data")).toBeTruthy();
});
