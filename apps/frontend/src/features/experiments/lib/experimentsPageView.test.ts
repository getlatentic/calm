import { describe, expect, it } from "vitest";

import { experimentsPageView } from "./experimentsPageView";

describe("experimentsPageView", () => {
  it("adds the hypothesis to the heading when a lane locks one", () => {
    expect(experimentsPageView({ title: "Experiments", hypothesis: "H1", total: 2, filterCount: 0 }).heading).toBe(
      "Experiments · H1",
    );
    expect(experimentsPageView({ title: "Experiments", hypothesis: undefined, total: 2, filterCount: 0 }).heading).toBe(
      "Experiments",
    );
  });

  it("counts in the singular for one", () => {
    const view = (total: number) => experimentsPageView({ title: "t", hypothesis: undefined, total, filterCount: 0 });
    expect(view(1).lede).toBe("1 experiment");
    expect(view(0).lede).toBe("0 experiments");
  });

  it("shows the active filter count only when there is one", () => {
    const view = (filterCount: number) =>
      experimentsPageView({ title: "t", hypothesis: undefined, total: 1, filterCount });
    expect(view(0).filtersLabel).toBe("");
    expect(view(3).filtersLabel).toBe(" (3)");
  });
});
