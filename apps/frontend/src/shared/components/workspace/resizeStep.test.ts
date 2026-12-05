import { describe, expect, it } from "vitest";

import { STEP, widthAfterDrag, widthAfterKey } from "./resizeStep";

describe("widthAfterDrag", () => {
  it("widens the panel when the pointer moves left", () => {
    expect(widthAfterDrag({ x: 500, width: 360 }, 450)).toBe(410);
  });

  it("narrows the panel when the pointer moves right", () => {
    expect(widthAfterDrag({ x: 500, width: 360 }, 540)).toBe(320);
  });
});

describe("widthAfterKey", () => {
  it("widens on ArrowLeft and narrows on ArrowRight", () => {
    expect(widthAfterKey("ArrowLeft", 360)).toBe(360 + STEP);
    expect(widthAfterKey("ArrowRight", 360)).toBe(360 - STEP);
  });

  it("ignores every other key", () => {
    expect(widthAfterKey("Enter", 360)).toBeNull();
  });
});
