import { expect, it } from "vitest";

import type { Slide } from "./slideDeck";

import { canvasScale, slideLayout, smallerFit } from "./slideStage";

const slide = (over: Partial<Slide>): Slide => ({
  cover: false,
  figure: null,
  notes: "",
  objectives: [],
  points: [],
  step: "Core teaching",
  title: "The rule",
  ...over,
});

it("fits the 16:9 canvas by whichever side runs out first", () => {
  expect(canvasScale(640, 1000)).toBe(0.5);
  expect(canvasScale(2000, 360)).toBe(0.5);
  expect(canvasScale(640, 0)).toBe(0.5);
  expect(canvasScale(0, 720)).toBe(0);
});

it("shrinks text a step at a time, and stops at the smallest", () => {
  expect(smallerFit(1)).toBeCloseTo(0.9);
  expect(smallerFit(0.64)).toBeCloseTo(0.56);
  expect(smallerFit(0.56)).toBeNull();
});

it("lays a drawing beside several points, under a single point, and nowhere without one", () => {
  expect(slideLayout(slide({ cover: true }))).toBe("cover");
  expect(slideLayout(slide({ points: ["a", "b"] }))).toBe("points");
  expect(slideLayout(slide({ points: ["a"], figure: "\\draw" }))).toBe("figure");
  expect(slideLayout(slide({ points: ["a", "b"], figure: "\\draw" }))).toBe("points-and-figure");
});
