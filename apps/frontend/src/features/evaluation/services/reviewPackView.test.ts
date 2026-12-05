import { describe, expect, it } from "vitest";

import type { EvaluationReviewPackManifest } from "../types";

import { reviewPackView, stepAnchor, type StepBlockItem, stepBlockKey } from "./reviewPackView";

const manifest = (patch: Partial<EvaluationReviewPackManifest>) =>
  ({ steps: [], ...patch });
const twoSteps = [{ step_id: "a" }, { step_id: "b" }] as EvaluationReviewPackManifest["steps"];

describe("reviewPackView", () => {
  it("heads the pack by subtopic, then topic, then a default", () => {
    expect(reviewPackView(manifest({ subtopic: "S", topic: "T" }), false).heading).toBe("S");
    expect(reviewPackView(manifest({ topic: "T" }), false).heading).toBe("T");
    expect(reviewPackView(manifest({}), false).heading).toBe("Review pack");
  });

  it("joins the metadata and counts sections", () => {
    const view = reviewPackView(manifest({ subject: "Maths", week: 2, steps: twoSteps }), false);
    expect(view.meta).toBe("Maths · Week 2 · 2 sections");
    expect(reviewPackView(manifest({ steps: twoSteps.slice(0, 1) }), false).meta).toBe("1 section");
  });

  it("shows the navigator only when asked and there are steps", () => {
    expect(reviewPackView(manifest({ steps: twoSteps }), true).showNavigator).toBe(true);
    expect(reviewPackView(manifest({ steps: twoSteps }), false).showNavigator).toBe(false);
    expect(reviewPackView(manifest({}), true).showNavigator).toBe(false);
  });

  it("lists misconceptions only when there are some", () => {
    expect(reviewPackView(manifest({}), false).hasMisconceptions).toBe(false);
    expect(reviewPackView(manifest({ misconceptions: ["m"] }), false)).toMatchObject({
      hasMisconceptions: true,
      misconceptions: ["m"],
    });
  });
});

describe("stepAnchor", () => {
  it("numbers sections by position, never by step id", () => {
    expect(stepAnchor("pack", 0)).toBe("pack-section-01");
    expect(stepAnchor("pack", 11)).toBe("pack-section-12");
  });
});

describe("stepBlockKey", () => {
  it("uses the block id, or the step and position", () => {
    expect(stepBlockKey("s1", { id: "b1" } as StepBlockItem, 3)).toBe("b1");
    expect(stepBlockKey("s1", {} as StepBlockItem, 3)).toBe("s1-3");
  });
});
