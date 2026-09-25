import { describe, expect, it } from "vitest";

import { part1Rows, part2Rows } from "./chartData";
import { InstrumentCriterion, LessonResults } from "./types";

const criterion = (id: string, name: string): InstrumentCriterion => ({
  id,
  name,
  question: "",
  descriptors: [],
  notes: [],
  better: "",
});

describe("part1Rows", () => {
  it("puts each condition's mean under its criterion, then all criteria weighted by scores", () => {
    const results: LessonResults = {
      part_1: [
        { condition: "C0", criterion_id: "curriculum_objective_alignment", mean: 4, n: 2 },
        { condition: "C3", criterion_id: "curriculum_objective_alignment", mean: 5, n: 2 },
        { condition: "C3", criterion_id: "custom", mean: 3, n: 2 },
      ],
      part_2: [],
    };

    const rows = part1Rows(results, [
      criterion("curriculum_objective_alignment", "Addresses the objective"),
      criterion("custom", "A criterion with no short name"),
    ]);

    expect(rows).toEqual([
      { criterion: "Objective", C0: 4, C3: 5 },
      { criterion: "A criterion with no short name", C3: 3 },
      { criterion: "All criteria", C0: 4, C3: 4 },
    ]);
  });
});

describe("part2Rows", () => {
  it("gives each outcome's share of a criterion's comparisons", () => {
    const results: LessonResults = {
      part_1: [],
      part_2: [
        { criterion_id: "adaptive_calibration", favoured: "P1", strength: "clearly", count: 3 },
        { criterion_id: "adaptive_calibration", favoured: "neither", strength: null, count: 1 },
      ],
    };

    const [row] = part2Rows(results, [criterion("adaptive_calibration", "Support")]);

    expect(row.criterion).toBe("Support & challenge");
    expect(row.total).toBe(4);
    expect(row["P1 clearly better"]).toBe(75);
    expect(row["About the same"]).toBe(25);
    expect(row["P0 clearly better"]).toBe(0);
  });
});
