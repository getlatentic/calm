import { describe, expect, it } from "vitest";

import { filterChips } from "./learnerFilterChips";

describe("filterChips", () => {
  it("has no chips before the counts arrive", () => {
    expect(filterChips(undefined)).toEqual([]);
  });

  it("keeps only standings with learners, bands first, untested last", () => {
    const chips = filterChips({ remediate: 0, reinforce: 2, extend: 1, untested: 4 });
    expect(chips.map((chip) => chip.standing)).toEqual(["reinforce", "extend", "untested"]);
    expect(chips.map((chip) => chip.count)).toEqual([2, 1, 4]);
  });

  it("calls the untested chip 'Not tested yet'", () => {
    expect(filterChips({ remediate: 0, reinforce: 0, extend: 0, untested: 1 })[0].label).toBe("Not tested yet");
  });
});
