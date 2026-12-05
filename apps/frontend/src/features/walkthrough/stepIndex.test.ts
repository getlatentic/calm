import { describe, expect, it } from "vitest";

import { indexToStep, stepToIndex } from "./stepIndex";

describe("step numbering", () => {
  it("maps the first step to the first slide and back", () => {
    expect(stepToIndex(1)).toBe(0);
    expect(indexToStep(0)).toBe(1);
  });
});
