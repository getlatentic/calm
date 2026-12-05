import { describe, expect, it } from "vitest";

import { directoryLede, filterOptions, fromFilterValue, toFilterValue } from "./directoryFilters";

describe("filter values", () => {
  it("shows all while nothing is chosen and maps it back to empty", () => {
    expect(toFilterValue("")).toBe("all");
    expect(toFilterValue("s1")).toBe("s1");
    expect(fromFilterValue("all")).toBe("");
    expect(fromFilterValue("s1")).toBe("s1");
  });
});

describe("filterOptions", () => {
  it("leads with the all choice and tolerates no items yet", () => {
    expect(filterOptions("All schools", undefined, () => ({ value: "x", label: "x" }))).toEqual([
      { value: "all", label: "All schools" },
    ]);
    expect(filterOptions("All", [1, 2], (n) => ({ value: String(n), label: `n${n}` }))).toEqual([
      { value: "all", label: "All" },
      { value: "1", label: "n1" },
      { value: "2", label: "n2" },
    ]);
  });
});

describe("directoryLede", () => {
  it("counts learners and names the experiment", () => {
    expect(directoryLede(1, undefined)).toBe("1 learner across every school.");
    expect(directoryLede(3, "EXP1")).toBe("3 learners across every school, in EXP1.");
  });
});
