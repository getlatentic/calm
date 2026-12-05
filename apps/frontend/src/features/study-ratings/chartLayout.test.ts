import { describe, expect, it } from "vitest";

import type { ConditionMean } from "./types";

import { conditionsOf, formatMean, formatMeanOrDash, objectiveLegendType, rowsChartHeight } from "./chartLayout";

describe("chart layout", () => {
  it("lists each condition once, sorted", () => {
    const means = [{ condition: "P1" }, { condition: "P0" }, { condition: "P1" }] as ConditionMean[];
    expect(conditionsOf(means)).toEqual(["P0", "P1"]);
  });

  it("sizes a bar chart by its rows", () => {
    expect(rowsChartHeight(0)).toBe(60);
    expect(rowsChartHeight(3)).toBe(192);
  });

  it("formats means to two places, or a dash when there is none", () => {
    expect(formatMean(3.456)).toBe("3.46");
    expect(formatMeanOrDash(undefined)).toBe("—");
    expect(formatMeanOrDash(0)).toBe("0.00");
  });

  it("names only the first objective line in the legend", () => {
    expect(objectiveLegendType(0)).toBe("line");
    expect(objectiveLegendType(1)).toBe("none");
  });
});
