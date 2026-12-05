import { describe, expect, it } from "vitest";

import { deckNeighbours, deckSteps, numbered, slideKicker, stepPickerOptions } from "./journeyDeck";

const slides = [
  { title: "A", chapter: "One" },
  { title: "B", chapter: "One" },
  { title: "C", chapter: "Two" },
  { title: "D" },
];

describe("deckSteps", () => {
  it("heads a chapter once, at its first step", () => {
    expect(deckSteps(slides, 0).map((s) => s.chapterHeading)).toEqual(["One", null, "Two", null]);
  });

  it("numbers the steps and marks the current one", () => {
    const steps = deckSteps(slides, 1);
    expect(steps.map((s) => s.number)).toEqual([1, 2, 3, 4]);
    expect(steps.map((s) => s.isCurrent)).toEqual([false, true, false, false]);
    expect(steps[1].ariaCurrent).toBe("step");
    expect(steps[0].ariaCurrent).toBeUndefined();
    expect(steps[0].isFirst).toBe(true);
  });

  it("styles the current step apart from the others", () => {
    const steps = deckSteps(slides, 0);
    expect(steps[0].className).toContain("border-primary");
    expect(steps[1].className).toContain("border-transparent");
  });
});

describe("stepPickerOptions", () => {
  it("labels each step with its number", () => {
    expect(stepPickerOptions(slides)[2]).toEqual({ value: "2", label: "3. C" });
  });
});

describe("slideKicker", () => {
  it("names the chapter when there is one", () => {
    expect(slideKicker(slides[0], 1, 4)).toBe("One · Step 1 of 4");
    expect(slideKicker(slides[3], 4, 4)).toBe("Step 4 of 4");
  });
});

describe("deckNeighbours", () => {
  it("disables the missing neighbour at either end", () => {
    const first = deckNeighbours(slides, 0);
    expect(first.previous).toEqual({ label: "", disabled: true, index: -1 });
    expect(first.next).toEqual({ label: "B", disabled: false, index: 1 });
    expect(deckNeighbours(slides, 3).next.disabled).toBe(true);
  });
});

describe("numbered", () => {
  it("counts from one", () => {
    expect(numbered(["a", "b"])).toEqual([
      { item: "a", number: 1 },
      { item: "b", number: 2 },
    ]);
  });
});
