import { expect, it } from "vitest";

import { scrollRoom, scrollStep } from "./sideScroll";

it("has room forward while content runs past the right edge, and back once scrolled", () => {
  expect(scrollRoom({ clientWidth: 600, scrollLeft: 0, scrollWidth: 900 })).toEqual({ back: false, forward: true });
  expect(scrollRoom({ clientWidth: 600, scrollLeft: 300, scrollWidth: 900 })).toEqual({ back: true, forward: false });
});

it("treats a pixel of rounding as no room", () => {
  expect(scrollRoom({ clientWidth: 600, scrollLeft: 0.5, scrollWidth: 600.5 })).toEqual({
    back: false,
    forward: false,
  });
});

it("moves most of a screen at a time", () => {
  expect(scrollStep(600)).toBe(480);
});
