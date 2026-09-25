import { describe, expect, it } from "vitest";

import { outcomeCounts, overallMeans } from "./lessonResults";

describe("overallMeans", () => {
  it("weights each criterion by the scores behind it", () => {
    const overall = overallMeans([
      { condition: "C3", criterion_id: "a", mean: 4, n: 3 },
      { condition: "C3", criterion_id: "b", mean: 2, n: 1 },
      { condition: "C0", criterion_id: "a", mean: 3, n: 2 },
    ]);

    expect(overall.get("C3")).toEqual({ condition: "C3", criterion_id: "all", mean: 3.5, n: 4 });
    expect(overall.get("C0")?.mean).toBe(3);
  });
});

describe("outcomeCounts", () => {
  it("counts one criterion's comparisons in outcome order, P1's side first", () => {
    const counts = outcomeCounts(
      [
        { criterion_id: "fit", favoured: "P0", strength: "clearly", count: 2 },
        { criterion_id: "fit", favoured: "neither", strength: null, count: 1 },
        { criterion_id: "fit", favoured: "P1", strength: "clearly", count: 4 },
        { criterion_id: "other", favoured: "P1", strength: "slightly", count: 9 },
      ],
      "fit"
    );

    expect(counts).toEqual([4, 0, 1, 0, 2]);
  });
});
