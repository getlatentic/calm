import { describe, expect, it } from "vitest";

import { canPlay, describeStep, duration } from "./replaySteps";
import { ReplayStep } from "./types";

const written = (calls: number, seconds: number): ReplayStep => ({
  kind: "written",
  at: "2026-11-01T09:00:00Z",
  detail: "",
  run: { correlation_id: "DR-1", calls, seconds },
});

describe("describeStep", () => {
  it("says the engine wrote it, with its calls and time", () => {
    expect(describeStep(written(12, 210))).toEqual({
      actor: "engine",
      title: "The engine wrote it",
      note: "",
      runLine: "12 model calls · 4 min",
    });
  });

  it("says a run made before logging cannot be played", () => {
    const step = written(0, 0);
    expect(describeStep(step).runLine).toBe("Made before model calls were logged");
    expect(canPlay(step)).toBe(false);
  });

  it("gives a teacher's feedback no run", () => {
    const step: ReplayStep = {
      kind: "feedback",
      at: "2026-11-01T09:30:00Z",
      detail: "Shorten the notes",
      run: null,
    };
    expect(describeStep(step)).toMatchObject({
      actor: "teacher",
      title: "The teacher asked for a change",
      note: "Shorten the notes",
      runLine: null,
    });
    expect(canPlay(step)).toBe(false);
  });

  it("plays a run with logged calls", () => {
    expect(canPlay(written(3, 20))).toBe(true);
  });
});

describe("duration", () => {
  it("reads seconds under a minute and minutes after", () => {
    expect(duration(45)).toBe("45 s");
    expect(duration(90)).toBe("2 min");
  });
});
