import { describe, expect, it } from "vitest";

import type { Slide } from "./slideDeck";

import { thumbnailViews } from "./thumbnailWindow";

const slides = (count: number): Slide[] =>
  Array.from({ length: count }, (_, i) => ({
    title: `S${i}`,
    points: [],
    figure: null,
    notes: "",
    step: "",
    cover: i === 0,
    objectives: [],
  }));

describe("thumbnail window", () => {
  it("numbers each thumbnail by its place in the deck and marks the current one", () => {
    const views = thumbnailViews(slides(12), 11);
    expect(views.map((v) => [v.index, v.number, v.current])).toEqual([
      [5, 6, false],
      [6, 7, false],
      [7, 8, false],
      [8, 9, false],
      [9, 10, false],
      [10, 11, false],
      [11, 12, true],
    ]);
    expect(views[0].slide.title).toBe("S5");
  });
});
