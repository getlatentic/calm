import type { GazeSlot, Session, SessionState } from "@calm/attention";

// @vitest-environment jsdom
import { act, renderHook } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";

import type { Cue } from "./lookAwayScript";

import { useLookAwayRecording } from "./useLookAwayRecording";

beforeEach(() => vi.useFakeTimers());
afterEach(() => vi.useRealTimers());

const SCRIPT: Cue[] = [
  { id: "read", instruction: "Read", seconds: 3, expected: "on" },
  { id: "away", instruction: "Away", seconds: 3, expected: "off" },
];

/** A session whose readout says "on" for the first three seconds and "away" after. */
function fakeSession(): Pick<Session, "getState"> {
  const started = Date.now();
  return {
    getState: () => {
      const elapsed = (Date.now() - started) / 1000;
      const slot: GazeSlot = elapsed - 1.5 < 3 ? "on" : "away";
      const state: SessionState = {
        phase: "active",
        overlay: null,
        sectionId: "s1",
        sensor: { kind: "camera", consent: "granted", calibration: "valid" },
        probesShown: 0,
        gaze: null,
        trail: [slot, slot],
        suggestions: [],
      };
      return state;
    },
  };
}

it("steps through the cues and records one settled second at a time against them", () => {
  const session = fakeSession();
  const { result } = renderHook(() => useLookAwayRecording(session, SCRIPT, true));
  act(() => {
    vi.advanceTimersByTime(1_000);
  });
  expect(result.current.cue?.id).toBe("read");
  act(() => {
    vi.advanceTimersByTime(8_000);
  });
  expect(result.current.done).toBe(true);
  expect(result.current.rows.map((row) => [row.cue, row.slot])).toEqual([
    ["read", "on"],
    ["read", "on"],
    ["read", "on"],
    ["away", "away"],
    ["away", "away"],
    ["away", "away"],
  ]);
});
