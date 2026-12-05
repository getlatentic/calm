import { describe, expect, it } from "vitest";

import { planBasisOf } from "./planBasis";

describe("planBasisOf", () => {
  it("is empty when nothing is given", () => {
    const basis = planBasisOf({});
    expect(basis.isEmpty).toBe(true);
    expect(basis.summary).toBe("");
  });

  it("names only the parts present, in a fixed order", () => {
    const basis = planBasisOf({
      entry_behaviour: ["fractions"],
      references: ["a book"],
    });
    expect(basis.isEmpty).toBe(false);
    expect(basis.hasMaterials).toBe(false);
    expect(basis.summary).toBe("What students know · Sources");
  });
});
