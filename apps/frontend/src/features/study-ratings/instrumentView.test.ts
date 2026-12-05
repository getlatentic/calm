import { describe, expect, it } from "vitest";

import type { InstrumentCriterion, StudyInstrument } from "./types";

import { numbered, scaleGuideView, scaleSummary } from "./instrumentView";

const instrument = {
  comparison: ["P1", "P0"],
  scale: [
    [1, "poor"],
    [2, "fair"],
  ],
} as unknown as StudyInstrument;
const criterion = { descriptors: ["a", "b"], better: "clearer" } as unknown as InstrumentCriterion;

describe("scaleSummary", () => {
  it("lists the comparison options or the scale", () => {
    expect(scaleSummary(instrument, true)).toBe("Each criterion was marked once on: P1 · P0.");
    expect(scaleSummary(instrument, false)).toBe("Each criterion was scored 1 to 5: 1 — poor; 2 — fair.");
  });
});

describe("scaleGuideView", () => {
  it("uses descriptors for scores, and the better line for comparisons when there is one", () => {
    expect(scaleGuideView(criterion, false)).toEqual({ kind: "descriptors", descriptors: ["a", "b"] });
    expect(scaleGuideView(criterion, true)).toEqual({ kind: "better", better: "clearer" });
    expect(scaleGuideView({ ...criterion, better: "" }, true)).toEqual({ kind: "none" });
  });
});

describe("numbered", () => {
  it("counts from one", () => {
    expect(numbered(["x", "y"])).toEqual([
      { item: "x", ordinal: 1 },
      { item: "y", ordinal: 2 },
    ]);
  });
});
