import { describe, expect, it } from "vitest";

import { ALL, NO_FILTERS, selectedValue, withFilter } from "./lessonPreviewFilters";

describe("lesson preview filters", () => {
  it("shows all for a filter that is not set", () => {
    expect(selectedValue(NO_FILTERS, "grade")).toBe(ALL);
    expect(selectedValue({ ...NO_FILTERS, grade: "SS1" }, "grade")).toBe("SS1");
  });

  it("sets a filter and clears it again on all", () => {
    const set = withFilter(NO_FILTERS, "term", "First Term");
    expect(set.term).toBe("First Term");
    expect(withFilter(set, "term", ALL).term).toBe("");
  });
});
