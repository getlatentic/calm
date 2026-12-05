import { describe, expect, it } from "vitest";

import { placeLine } from "./placeLine";

describe("placeLine", () => {
  it("joins what is known and skips what is missing", () => {
    expect(placeLine({ subject: "Maths", grade: null, term: "T1", week: 3 })).toBe("Maths · T1 · Week 3");
  });

  it("keeps week zero", () => {
    expect(placeLine({ week: 0 })).toBe("Week 0");
  });

  it("is empty without a curriculum", () => {
    expect(placeLine(undefined)).toBe("");
  });
});
