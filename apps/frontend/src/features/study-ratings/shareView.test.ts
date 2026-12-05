import { describe, expect, it } from "vitest";

import type { InstrumentCriterion, LessonResults } from "./types";

import { formatPercent, part2Rows, sideView } from "./shareView";

describe("sideView", () => {
  it("shows the clear count only when a side was chosen at all", () => {
    expect(sideView(1, 1, 4)).toMatchObject({ clearly: 1, showClearly: true, share: { count: 2, of: 4, percent: 50 } });
    expect(sideView(0, 0, 4).showClearly).toBe(false);
  });
});

describe("formatPercent", () => {
  it("rounds to one decimal", () => {
    expect(formatPercent({ count: 1, of: 3, percent: 33.3 })).toBe("33.3%");
  });
});

describe("part2Rows", () => {
  it("splits a criterion's comparisons into P1, same and P0", () => {
    const results = {
      part_2: [{ criterion_id: "c1", outcome: "p1_clearly", count: 2 }],
    } as unknown as LessonResults;
    const rows = part2Rows(results, [{ id: "c1", name: "Clarity" } as InstrumentCriterion]);
    expect(rows).toHaveLength(1);
    expect(rows[0].name).toBe("Clarity");
    expect(rows[0].p1.share.of).toBe(rows[0].same.of);
  });
});
