import { describe, expect, it } from "vitest";

import { createMaterialRequest } from "./createMaterialRequest";

const base = {
  choosesSources: false,
  takesInstructions: false,
  sources: "textbook" as const,
  instructions: " shorter ",
};

describe("createMaterialRequest", () => {
  it("sends the sources only for a type that chooses them", () => {
    expect(createMaterialRequest({ ...base, choosesSources: true })).toEqual({
      sources: "textbook",
      instructions: undefined,
    });
    expect(createMaterialRequest(base).sources).toBeUndefined();
  });
  it("sends trimmed instructions only for a type that takes them, and never blank ones", () => {
    expect(createMaterialRequest({ ...base, takesInstructions: true }).instructions).toBe("shorter");
    expect(
      createMaterialRequest({ ...base, takesInstructions: true, instructions: "   " }).instructions,
    ).toBeUndefined();
    expect(createMaterialRequest(base).instructions).toBeUndefined();
  });
});
