import { describe, expect, it } from "vitest";

import type { AnySessionEvent, GazeFeatures } from "./events";

import { evaluate, type LabelledObservation, MIN_PER_CLASS, observationsOf } from "./evaluate";
import { must } from "./must";
import { seeded } from "./random";

const window = (outside: number, headTurn: number, faceProportion = 1): GazeFeatures => ({
  windowMs: 20_000,
  sampleCount: 400,
  validProportion: 0.95,
  outsideProportion: outside,
  quality: "valid",
  face: { faceProportion, headTurn, headPitch: 0, eyeOpenness: 0.27, blinksPerMin: 15, gazeSpreadPx: 150 },
});

/** A learner whose drift shows as a turned head with gaze still on the text, the case a gaze-only rule misses. */
function headTurner(n: number, seed: number): LabelledObservation[] {
  const rand = seeded(seed);
  return Array.from({ length: n }, (_, i) => {
    const unrelated = i % 2 === 0;
    return {
      features: window(rand() * 0.3, unrelated ? 0.35 + rand() * 0.15 : rand() * 0.1),
      unrelated,
      origin: "random",
      session: `s${i % 3}`,
    };
  });
}

describe("evaluating the arms against a learner's own answers", () => {
  it("separates a learner whose pattern the fixed rule cannot see, using leave-one-out", () => {
    const result = evaluate(headTurner(60, 5));
    const [fixed, prior, learned] = result.arms;
    expect(result.caution).toBeNull();
    expect(fixed?.recall).toBe(0);
    expect(prior?.recall).toBeLessThan(0.2);
    expect(learned?.recall).toBeGreaterThan(0.9);
    expect(learned?.auc).toBeGreaterThan(0.95);
    expect(learned?.balancedAccuracy).toBeGreaterThan(0.9);
  });

  it("does not credit the learned arm when the answers carry no pattern in the window", () => {
    const rand = seeded(9);
    const noise: LabelledObservation[] = Array.from({ length: 80 }, (_, i) => ({
      features: window(rand() * 0.3, rand() * 0.2),
      unrelated: rand() < 0.5,
      origin: "random",
      session: `s${i % 4}`,
    }));
    const learned = evaluate(noise).arms[2];
    expect(learned?.auc).toBeGreaterThan(0.25);
    expect(learned?.auc).toBeLessThan(0.75);
  });

  it("says the numbers mean nothing with too few answers of either kind", () => {
    expect(evaluate(headTurner(6, 1)).caution).toMatch(new RegExp(`at least ${MIN_PER_CLASS} of each`));
    expect(evaluate([]).arms.every((a) => a.precision === null)).toBe(true);
  });

  it("never scores the learned arm on a window it was fitted on", () => {
    // Two identical windows with opposite labels: fitted on both it would sit at the middle,
    // left out it is pulled by the other one and gets this one wrong.
    const w = window(0.1, 0.4);
    const obs: LabelledObservation[] = [
      { features: w, unrelated: true, origin: "random", session: "a" },
      { features: w, unrelated: false, origin: "random", session: "a" },
    ];
    const learned = must(evaluate(obs).arms[2], "learned arm");
    expect(learned.tp + learned.fn).toBe(1);
    expect(learned.tp).toBe(0);
  });
});

describe("reading labelled windows from an export", () => {
  const ev = (kind: string, tsMs: number, payload: unknown, origin?: string) =>
    ({
      eventId: `${kind}${tsMs}`,
      sessionId: "s",
      tsMs,
      objectiveId: "o",
      kind,
      payload,
      ...(origin ? { origin } : {}),
    }) as unknown as AnySessionEvent;

  it("takes attention_label events, skipping unsure answers and windows that did not exist", () => {
    const events = [
      ev("attention_label", 1, { thought: "task_unrelated", features: window(0.9, 0.2), learned: true }, "random"),
      ev("attention_label", 2, { thought: "unsure", features: window(0.9, 0.2), learned: false }, "random"),
      ev("attention_label", 3, { thought: "task_related", features: null, learned: false }, "random"),
    ];
    expect(observationsOf("s", events)).toHaveLength(1);
  });

  it("pairs a thought report in an older export with the window just before it", () => {
    const events = [
      ev("gaze_window_observed", 40_000, window(0.95, 0.2)),
      ev("thought_reported", 50_000, { state: "task_unrelated" }, "detector_triggered"),
      ev("thought_reported", 120_000, { state: "task_related" }, "random"),
    ];
    const obs = observationsOf("s", events);
    expect(obs).toHaveLength(1);
    expect(obs[0]).toMatchObject({ unrelated: true, origin: "detector_triggered" });
  });
});
