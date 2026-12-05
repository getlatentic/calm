import { expect, it } from "vitest";

import type { InvestigationResultsRollup } from "./experiments";

import { resolveRollupView } from "./investigationRollupView";

const rollup = (experiment_count: number) => ({ experiment_count }) as InvestigationResultsRollup;

it("waits while loading", () => {
  expect(resolveRollupView(rollup(2), true)).toEqual({ kind: "loading" });
});

it("is missing when there is no rollup or it has no experiments", () => {
  expect(resolveRollupView(undefined, false)).toEqual({ kind: "missing" });
  expect(resolveRollupView(rollup(0), false)).toEqual({ kind: "missing" });
});

it("carries a rollup that has experiments", () => {
  const withTwo = rollup(2);
  expect(resolveRollupView(withTwo, false)).toEqual({ kind: "ready", data: withTwo });
});
