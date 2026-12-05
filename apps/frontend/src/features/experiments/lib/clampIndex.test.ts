import { describe, expect, it } from "vitest";

import { clampIndex } from "./clampIndex";

describe("clampIndex", () => {
  it("keeps a valid index and pulls others to the ends", () => {
    expect(clampIndex(2, 5)).toBe(2);
    expect(clampIndex(-1, 5)).toBe(0);
    expect(clampIndex(9, 5)).toBe(4);
  });
  it("is 0 for an empty list", () => {
    expect(clampIndex(3, 0)).toBe(0);
  });
});
