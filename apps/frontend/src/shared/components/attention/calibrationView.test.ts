import { describe, expect, it } from "vitest";

import { calibrationCopy, dotAppearance, dotLabel, type CalibrationView } from "./calibrationView";

const training: CalibrationView = { kind: "training", point: { x: 1, y: 2 }, dot: 2, dots: 9, clicksLeft: 3 };
const verifying: CalibrationView = { kind: "verifying", point: undefined, dot: 1, dots: 5 };

it("asks for clicks while training and counts the dots", () => {
  expect(calibrationCopy(training)).toEqual({
    title: "Look at each dot and click it",
    text: "Click each dot 4 times while you look at it. Dot 2 of 9.",
  });
  expect(dotLabel(training)).toBe("Dot 2, click 3 more times");
});

it("asks for a steady look while verifying", () => {
  expect(calibrationCopy(verifying).text).toBe("Keep your head still and look at the dot (1 of 5). Nothing to click.");
  expect(dotLabel(verifying)).toBe("Look at this dot");
});

describe("dotAppearance", () => {
  const point = { x: 1, y: 2 };

  it("is clickable and counts down while training", () => {
    expect(dotAppearance({ kind: "training", point, dot: 1, dots: 9, clicksLeft: 3 })).toEqual({
      tabIndex: 0,
      tone: "bg-accent",
      count: 3,
    });
  });

  it("is dim, skipped by Tab and unnumbered while verifying", () => {
    expect(dotAppearance({ kind: "verifying", point, dot: 1, dots: 5 })).toEqual({
      tabIndex: -1,
      tone: "bg-accent/50",
      count: "",
    });
  });
});
