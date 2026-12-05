import { describe, expect, it } from "vitest";

import { clampIndex, isFirstIndex, isLastIndex, nextIndex, pagerTitle, previousIndex } from "./pageIndex";

describe("pageIndex", () => {
  it("keeps the index inside the parts", () => {
    expect(clampIndex(-3, 4)).toBe(0);
    expect(clampIndex(9, 4)).toBe(3);
    expect(clampIndex(2, 4)).toBe(2);
    expect(clampIndex(5, 0)).toBe(0);
  });
  it("stops at both ends", () => {
    expect(previousIndex(0)).toBe(0);
    expect(previousIndex(2)).toBe(1);
    expect(nextIndex(3, 4)).toBe(3);
    expect(nextIndex(1, 4)).toBe(2);
  });
  it("knows the first and the last part", () => {
    expect(isFirstIndex(0)).toBe(true);
    expect(isFirstIndex(1)).toBe(false);
    expect(isLastIndex(3, 4)).toBe(true);
    expect(isLastIndex(2, 4)).toBe(false);
  });
  it("titles the part shown by the caller's heading, else by its place", () => {
    expect(pagerTitle({ index: 1, count: 3, label: "Step" })).toBe("Step 2 of 3");
    expect(pagerTitle({ index: 1, count: 3, label: "Step", heading: (i) => `Part ${i}` })).toBe("Part 1");
  });
});
