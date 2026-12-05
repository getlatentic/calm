import { describe, expect, it } from "vitest";

import { tipPlacement } from "./tipPlacement";

const window = { width: 1000, height: 800 };

describe("tipPlacement", () => {
  it("sits under the target, right edges aligned", () => {
    expect(tipPlacement({ top: 100, left: 400, width: 300, height: 50 }, "below", window)).toEqual({
      left: 380,
      top: 162,
    });
  });

  it("sits above the target, measured from the window's bottom", () => {
    expect(tipPlacement({ top: 700, left: 900, width: 100, height: 50 }, "above", window)).toEqual({
      left: 668,
      bottom: 112,
    });
  });

  it("stays 12px inside the left edge", () => {
    expect(tipPlacement({ top: 0, left: 0, width: 100, height: 10 }, "below", window).left).toBe(12);
  });
});
