import { describe, expect, it } from "vitest";

import { changeSummary } from "./changeSummary";

describe("changeSummary", () => {
  it("says only that it changed when no step is named", () => {
    expect(changeSummary(0)).toBe("changed");
  });
  it("counts steps, singular for one", () => {
    expect(changeSummary(1)).toBe("1 step changed");
    expect(changeSummary(3)).toBe("3 steps changed");
  });
});
