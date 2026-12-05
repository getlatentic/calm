import { describe, expect, it } from "vitest";

import { tikzView } from "./tikzView";

const tikz = (id: string) => `/t/${id}`;

describe("tikzView", () => {
  it("falls back to the caption when the host serves no drawings or the drawing failed", () => {
    expect(tikzView({ failed: false, tikz: undefined, drawnId: "x", caption: "Cap" })).toEqual({
      kind: "fallback",
      text: "Figure: Cap",
    });
    expect(tikzView({ failed: true, tikz, drawnId: "x" })).toEqual({
      kind: "fallback",
      text: "A figure the teacher drew is not available here.",
    });
  });
  it("shows the drawing once its id is known, and a placeholder before", () => {
    expect(tikzView({ failed: false, tikz, drawnId: "abc", caption: null })).toEqual({
      kind: "drawing",
      src: "/t/abc",
      alt: "A figure the teacher drew",
    });
    expect(tikzView({ failed: false, tikz, drawnId: null })).toEqual({ kind: "loading" });
  });
});
