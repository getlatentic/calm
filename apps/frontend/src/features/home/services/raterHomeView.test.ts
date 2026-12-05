import { describe, expect, it } from "vitest";

import { resolveRaterHome } from "./raterHomeView";

describe("resolveRaterHome", () => {
  it("waits while the queue loads", () => {
    expect(resolveRaterHome(true, undefined)).toEqual({ kind: "loading" });
  });

  it("shows the empty state when nothing is assigned", () => {
    expect(resolveRaterHome(false, { h1: [], h2: [], audit: [] })).toEqual({ kind: "noAssignments" });
    expect(resolveRaterHome(false, undefined)).toEqual({ kind: "noAssignments" });
  });

  it("words each card with its count, singular or plural", () => {
    const view = resolveRaterHome(false, { h1: [1], h2: [1, 2], audit: [{}] });
    expect(view.kind).toBe("queues");
    if (view.kind !== "queues") {
      return;
    }
    expect(view.cards.map((card) => card.body.split(" · ")[0])).toEqual([
      "1 lesson assigned",
      "2 focal learners assigned",
      "1 item assigned",
    ]);
  });

  it("names the adjudicator share of the audit", () => {
    const view = resolveRaterHome(false, {
      h1: [],
      h2: [],
      audit: [{ is_adjudicator: true }, { is_adjudicator: false }],
    });
    expect(view.kind === "queues" && view.cards[0].body).toMatch(/^2 items \(1 as adjudicator\) · /);
  });
});
