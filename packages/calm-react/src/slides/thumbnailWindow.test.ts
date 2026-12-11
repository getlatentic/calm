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
  it("numbers each thumbnail among the slides that teach and marks the current one", () => {
    const views = thumbnailViews(slides(12), 11);
    expect(views.map((v) => [v.index, v.mark, v.current])).toEqual([
      [5, "5", false],
      [6, "6", false],
      [7, "7", false],
      [8, "8", false],
      [9, "9", false],
      [10, "10", false],
      [11, "11", true],
    ]);
    expect(views[0].slide.title).toBe("S5");
  });

  it("gives the cover no number", () => {
    const [cover] = thumbnailViews(slides(3), 0);
    expect([cover.mark, cover.name]).toEqual(["Cover", "Cover: S0"]);
  });
});
