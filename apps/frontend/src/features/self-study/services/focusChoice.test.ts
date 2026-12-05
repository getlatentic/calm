import { describe, expect, it } from "vitest";

import { adultTickMissing, focusChoices, resolveFocusStart } from "./focusChoice";

describe("focusChoices", () => {
  it("marks only the picked source as selected", () => {
    expect(focusChoices("recorded").map((c) => [c.source, c.selected])).toEqual([
      ["camera", false],
      ["recorded", true],
    ]);
  });
});

describe("resolveFocusStart", () => {
  it("opens the recorded gaze without asking for the adult box", () => {
    expect(resolveFocusStart("recorded", false)).toBe("recorded");
  });
  it("opens the camera only once the adult box is ticked", () => {
    expect(resolveFocusStart("camera", true)).toBe("camera");
    expect(resolveFocusStart("camera", false)).toBe("askAdult");
  });
});

describe("adultTickMissing", () => {
  it("flags the box only on the camera choice, after a nudge, while unticked", () => {
    expect(adultTickMissing("camera", true, false)).toBe(true);
    expect(adultTickMissing("camera", false, false)).toBe(false);
    expect(adultTickMissing("camera", true, true)).toBe(false);
    expect(adultTickMissing("recorded", true, false)).toBe(false);
  });
});
