import { describe, expect, it } from "vitest";

import { barHeight, barWidth } from "./barHeight";

describe("barHeight", () => {
  it("scales the share to a percentage", () => {
    expect(barHeight(0.8, 10)).toBe("80%");
  });
  it("keeps a short bar at the floor", () => {
    expect(barHeight(0.01, 10)).toBe("10%");
  });
  it("uses half when there are no counts", () => {
    expect(barHeight(null, 6)).toBe("50%");
  });
});

describe("barWidth", () => {
  it("rounds the share to a whole percentage", () => {
    expect(barWidth(0.666)).toBe("67%");
  });
});
