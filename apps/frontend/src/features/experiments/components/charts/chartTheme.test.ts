import { describe, expect, it } from "vitest";

import { CHART, SERIES, deltaColor, formatTooltipValue, learnerSeriesKey, seriesColor } from "./chartTheme";

describe("chart helpers", () => {
  it("formats a tooltip value to two digits", () => {
    expect(formatTooltipValue(1.236)).toBe("1.24");
    expect(formatTooltipValue("2")).toBe("2.00");
  });

  it("repeats the series palette past its end", () => {
    expect(seriesColor(0)).toBe(SERIES[0]);
    expect(seriesColor(SERIES.length)).toBe(SERIES[0]);
  });

  it("draws a gain in the accent and a loss in danger, with zero a gain", () => {
    expect(deltaColor(0)).toBe(CHART.accent);
    expect(deltaColor(0.5)).toBe(CHART.accent);
    expect(deltaColor(-0.1)).toBe(CHART.danger);
  });

  it("names learners from one", () => {
    expect(learnerSeriesKey(0)).toBe("Learner 1");
    expect(learnerSeriesKey(2)).toBe("Learner 3");
  });
});
