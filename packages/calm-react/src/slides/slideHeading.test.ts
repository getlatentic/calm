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

it("heads a slide by its place in the deck and its step", () => {
  expect(slideHeading([slide("Cover"), slide("Intro")], 1)).toBe("Slide 2 of 2 · Intro");
});
