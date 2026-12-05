import { describe, expect, it } from "vitest";

import { blankExperimentFilters } from "./blankExperimentFilters";
import { activeExperimentFilterCount } from "./experiments";

describe("blankExperimentFilters", () => {
  it("sets nothing for the list of every experiment", () => {
    const filters = blankExperimentFilters();
    expect(filters.hypothesis).toBe("");
    expect(activeExperimentFilterCount(filters)).toBe(0);
  });

  it("starts a hypothesis lane on its own hypothesis", () => {
    const filters = blankExperimentFilters("H2");
    expect(filters.hypothesis).toBe("H2");
    expect(filters.query).toBe("");
    expect(activeExperimentFilterCount(filters, "H2")).toBe(0);
  });
});
