import { describe, expect, it } from "vitest";

import type { VisualBlock } from "./lesson-schema";

import { visualFigure } from "./visualFigure";

const block = (extra: Partial<VisualBlock>): VisualBlock =>
  ({ type: "visual", variant: "image", ...extra }) as VisualBlock;

describe("visualFigure", () => {
  it("draws an image that has a url, alt from the caption", () => {
    expect(visualFigure(block({ url: "/a.png", caption: "Cap" }))).toEqual({
      kind: "image",
      url: "/a.png",
      alt: "Cap",
    });
    expect(visualFigure(block({ url: "/a.png" }))).toEqual({ kind: "image", url: "/a.png", alt: "Lesson visual" });
  });
  it("draws a TikZ drawing that has a source", () => {
    expect(visualFigure(block({ variant: "diagram_tikz", source_tikz: "\\draw" }))).toEqual({
      kind: "tikz",
      source: "\\draw",
    });
  });
  it("marks an image with no url as missing", () => {
    expect(visualFigure(block({}))).toEqual({ kind: "missingImage" });
  });
  it("draws nothing for a TikZ block with no source or another variant", () => {
    expect(visualFigure(block({ variant: "diagram_tikz" }))).toEqual({ kind: "none" });
    expect(visualFigure(block({ variant: "diagram_clock" }))).toEqual({ kind: "none" });
  });
});
