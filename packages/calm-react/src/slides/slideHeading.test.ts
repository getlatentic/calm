import { expect, it } from "vitest";

import { type Slide, slideHeading } from "./slideDeck";

const slide = (step: string): Slide => ({
  title: "T",
  points: [],
  figure: null,
  notes: "",
  step,
  cover: false,
  objectives: [],
});

const cover: Slide = { ...slide("Cover"), cover: true };

it("heads a slide by its place among the slides that teach, and its step", () => {
  expect(slideHeading([slide("Intro"), slide("Core")], 1)).toBe("Slide 2 of 2 · Core");
});

it("leaves the cover out of the count, so the deck's total matches the lesson board", () => {
  expect(slideHeading([cover, slide("Intro"), slide("Core")], 0)).toBe("Cover");
  expect(slideHeading([cover, slide("Intro"), slide("Core")], 2)).toBe("Slide 2 of 2 · Core");
});
