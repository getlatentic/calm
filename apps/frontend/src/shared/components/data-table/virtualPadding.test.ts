import { describe, expect, it } from "vitest";

import { virtualPadding } from "./virtualPadding";

describe("virtualPadding", () => {
  it("pads above the first row in view and below the last", () => {
    expect(
      virtualPadding(
        [
          { start: 100, end: 152 },
          { start: 152, end: 204 },
        ],
        1000,
      ),
    ).toEqual({ top: 100, bottom: 796 });
  });

  it("has no padding when no row is in view", () => {
    expect(virtualPadding([], 0)).toEqual({ top: 0, bottom: 0 });
  });
});
