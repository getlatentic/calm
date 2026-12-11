import { describe, expect, it } from "vitest";

import { STEP, widthAfterDrag, widthAfterKey } from "./resizeStep";

describe("widthAfterDrag", () => {
  it("widens a right panel, whose edge is on its left, when the pointer moves left", () => {
    expect(widthAfterDrag({ x: 500, width: 360 }, 450, "left")).toBe(410);
    expect(widthAfterDrag({ x: 500, width: 360 }, 540, "left")).toBe(320);
  });

  it("widens a left column, whose edge is on its right, when the pointer moves right", () => {
    expect(widthAfterDrag({ x: 500, width: 370 }, 540, "right")).toBe(410);
    expect(widthAfterDrag({ x: 500, width: 370 }, 450, "right")).toBe(320);
  });
});

describe("widthAfterKey", () => {
  it("moves the edge the way the arrow points", () => {
    expect(widthAfterKey("ArrowLeft", 360, "left")).toBe(360 + STEP);
    expect(widthAfterKey("ArrowRight", 360, "left")).toBe(360 - STEP);
    expect(widthAfterKey("ArrowRight", 370, "right")).toBe(370 + STEP);
    expect(widthAfterKey("ArrowLeft", 370, "right")).toBe(370 - STEP);
  });

  it("ignores every other key", () => {
    expect(widthAfterKey("Enter", 360, "left")).toBeNull();
  });
});
