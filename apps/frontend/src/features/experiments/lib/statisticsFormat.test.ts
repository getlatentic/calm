import { describe, expect, it } from "vitest";

import { conditionStat, fmt, orDash, spreadSuffix } from "./statisticsFormat";

describe("fmt", () => {
  it("rounds to two digits and shows a dash for missing values", () => {
    expect(fmt(1.2345)).toBe("1.23");
    expect(fmt(1, 0)).toBe("1");
    expect(fmt(null)).toBe("—");
    expect(fmt(undefined)).toBe("—");
  });
});

describe("spreadSuffix", () => {
  it("shows the spread only when there is one", () => {
    expect(spreadSuffix({ n: 3, mean: 1, std: 0.4 })).toBe(" ± 0.40");
    expect(spreadSuffix({ n: 3, mean: 1, std: null })).toBe("");
  });
});

describe("conditionStat", () => {
  it("falls back to an empty stat for an unrated condition", () => {
    expect(conditionStat({}, "C0")).toEqual({ n: 0, mean: null, std: null });
    expect(conditionStat({ C0: { n: 2, mean: 1, std: 0 } }, "C0").n).toBe(2);
  });
});

describe("orDash", () => {
  it("keeps a number and shows a dash for none", () => {
    expect(orDash(0)).toBe(0);
    expect(orDash(3.5)).toBe(3.5);
    expect(orDash(null)).toBe("—");
    expect(orDash(undefined)).toBe("—");
  });
});
