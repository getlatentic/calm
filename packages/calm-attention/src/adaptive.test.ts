import { describe, expect, it } from "vitest";

import type { GazeFeatures } from "./events";

import { AdaptiveDecider } from "./adaptive";
import { LearnerModel } from "./learner";
import { featureVector, fitLogistic, type LabelledWindow, PRIOR, probability } from "./logistic";
import { must } from "./must";
import { emptyProfile, parseProfile } from "./profile";
import { seeded } from "./random";

const face = (over: Partial<NonNullable<GazeFeatures["face"]>> = {}) => ({
  faceProportion: 1,
  headTurn: 0.05,
  headPitch: 0,
  eyeOpenness: 0.28,
  blinksPerMin: 15,
  gazeSpreadPx: 150,
  ...over,
});
const window = (
  over: Partial<GazeFeatures> = {},
  f: Partial<NonNullable<GazeFeatures["face"]>> = {},
): GazeFeatures => ({
  windowMs: 20_000,
  sampleCount: 400,
  validProportion: 0.95,
  outsideProportion: 0.05,
  quality: "valid",
  face: face(f),
  ...over,
});

const reading = window();
const lookingAway = window({ outsideProportion: 0.97 }, { headTurn: 0.2 });
const faceGone = window(
  { validProportion: 0.1, outsideProportion: 0, quality: "poor" },
  { faceProportion: 0.05, headTurn: 0.4 },
);
/** Gaze stays on the lesson but the head is turned: a pattern the prior does not know. */
const headTurnedOnly = window({ outsideProportion: 0.15 }, { headTurn: 0.42, faceProportion: 0.85 });

function learnerWith(labels: [GazeFeatures, "task_related" | "task_unrelated"][]): LearnerModel {
  const learner = new LearnerModel();
  labels.forEach(([f, thought]) => learner.observeThought(f, thought, "random"));
  return learner;
}

describe("the prior, before anything is learned", () => {
  const decider = new AdaptiveDecider(new LearnerModel());

  it("stays quiet while the learner reads", () => {
    expect(decider.verdict(0, reading).propose).toBe(false);
  });

  it("proposes when gaze has been away, and when the face has gone", () => {
    expect(decider.verdict(0, lookingAway).propose).toBe(true);
    expect(decider.verdict(0, faceGone).propose).toBe(true);
  });

  it("does not propose for a replay window with tracking lost and no face data", () => {
    const lost: GazeFeatures = {
      windowMs: 20_000,
      sampleCount: 0,
      validProportion: 0,
      outsideProportion: 0,
      quality: "poor",
    };
    expect(decider.verdict(0, lost).propose).toBe(false);
  });

  it("reads an empty window from a running sensor as nothing seen", () => {
    expect(
      featureVector({
        windowMs: 20_000,
        sampleCount: 0,
        validProportion: 0,
        outsideProportion: 0,
        quality: "missing",
      })[2],
    ).toBe(1);
  });
});

describe("learning from a learner's own probe answers", () => {
  const labels: [GazeFeatures, "task_related" | "task_unrelated"][] = [
    [headTurnedOnly, "task_unrelated"],
    [window({ outsideProportion: 0.12 }, { headTurn: 0.4 }), "task_unrelated"],
    [window({ outsideProportion: 0.2 }, { headTurn: 0.45 }), "task_unrelated"],
    [window({ outsideProportion: 0.1 }, { headTurn: 0.38 }), "task_unrelated"],
    [reading, "task_related"],
    [window({ outsideProportion: 0.08 }, { headTurn: 0.04 }), "task_related"],
    [window({ outsideProportion: 0.12 }, { headTurn: 0.08 }), "task_related"],
    [window({ outsideProportion: 0.05 }, { headTurn: 0.06 }), "task_related"],
  ];

  it("starts to propose for this learner's own pattern, which the prior ignores", () => {
    const before = new AdaptiveDecider(new LearnerModel()).verdict(0, headTurnedOnly);
    const after = new AdaptiveDecider(learnerWith(labels)).verdict(0, headTurnedOnly);
    expect(before.propose).toBe(false);
    expect(after.propose).toBe(true);
    expect(must(after.score, "after score")).toBeGreaterThan(must(before.score, "before score"));
  });

  it("keeps reading quiet and still catches looking away after learning", () => {
    const decider = new AdaptiveDecider(learnerWith(labels));
    expect(decider.verdict(0, reading).propose).toBe(false);
    expect(decider.verdict(0, lookingAway).propose).toBe(true);
  });

  it("does not depend on the order the answers arrived in", () => {
    const a = learnerWith(labels).model();
    const b = learnerWith([...labels].reverse()).model();
    a.weights.forEach((w, i) => expect(w).toBeCloseTo(must(b.weights[i], "weight"), 6));
    expect(a.bias).toBeCloseTo(b.bias, 6);
  });

  it("is held near the prior by two contradicting answers", () => {
    const model = learnerWith([
      [lookingAway, "task_related"],
      [lookingAway, "task_unrelated"],
    ]).model();
    model.weights.forEach((w, i) => expect(Math.abs(w - must(PRIOR.weights[i], "prior weight"))).toBeLessThan(1.5));
  });

  it("does not learn from an unsure answer, and weighs a detector-triggered answer less", () => {
    const learner = new LearnerModel();
    expect(learner.observeThought(reading, "unsure", "random")).toBe(false);
    expect(learner.profile.examples).toHaveLength(0);
    learner.observeThought(reading, "task_related", "detector_triggered");
    expect(learner.profile.examples[0]?.weight).toBe(0.5);
  });

  it("learns the true pattern from many noisy labels", () => {
    const rand = seeded(11);
    const examples: LabelledWindow[] = [];
    for (let i = 0; i < 120; i += 1) {
      const turned = rand() < 0.5;
      const f = window({ outsideProportion: rand() * 0.3 }, { headTurn: turned ? 0.35 + rand() * 0.15 : rand() * 0.1 });
      const flipped = rand() < 0.1;
      examples.push({ x: featureVector(f), y: turned === flipped ? 0 : 1, weight: 1 });
    }
    const model = fitLogistic(examples);
    const turnedP = probability(model, featureVector(window({ outsideProportion: 0.1 }, { headTurn: 0.45 })));
    const straightP = probability(model, featureVector(window({ outsideProportion: 0.1 }, { headTurn: 0.03 })));
    expect(turnedP).toBeGreaterThan(0.7);
    expect(straightP).toBeLessThan(0.3);
  });
});

describe("sensitivity and the profile", () => {
  it("asking less often raises the bar and asking more often lowers it", () => {
    const base = new LearnerModel();
    const borderline = window({ outsideProportion: 0.8 });
    const score = (l: LearnerModel) => must(new AdaptiveDecider(l).verdict(0, borderline).score, "score");
    const less = new LearnerModel();
    less.applyChange({ preferences: { sensitivity: -1.4 } });
    const more = new LearnerModel();
    more.applyChange({ preferences: { sensitivity: 1.4 } });
    expect(score(less)).toBeLessThan(score(base));
    expect(score(more)).toBeGreaterThan(score(base));
  });

  it("clamps sensitivity", () => {
    const l = new LearnerModel();
    l.applyChange({ preferences: { sensitivity: 99 } });
    expect(l.profile.preferences.sensitivity).toBe(2);
  });

  it("round-trips through storage and ignores anything invalid", () => {
    const l = new LearnerModel();
    l.observeThought(reading, "task_related", "random");
    l.observeSupport("reread_section", 1);
    l.observeCheckin();
    expect(parseProfile(JSON.parse(JSON.stringify(l.profile)))).toEqual(l.profile);
    [null, 3, "x", {}, { version: 2 }, { version: 1, examples: [{ x: [9], y: 1, weight: 1 }] }].forEach((junk) => {
      expect(parseProfile(junk).examples).toEqual([]);
    });
    expect(
      parseProfile({ version: 1, preferences: { preferredSupport: "continue", breakAfterMs: 5, sensitivity: 99 } })
        .preferences,
    ).toEqual({ preferredSupport: null, breakAfterMs: null, sensitivity: 2 });
    expect(emptyProfile().examples).toEqual([]);
  });

  it("recommends what has helped this learner, only after enough tries", () => {
    const l = new LearnerModel();
    l.observeSupport("practice", 1);
    expect(l.ranking()).toEqual([]);
    l.observeSupport("practice", 1);
    l.observeSupport("reread_section", 0);
    l.observeSupport("reread_section", 0);
    expect(l.ranking()).toEqual(["practice"]);
    l.applyChange({ preferences: { preferredSupport: "worked_example" } });
    expect(l.ranking()).toEqual(["worked_example", "practice"]);
  });
});
