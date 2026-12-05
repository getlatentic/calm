import { expect, it } from "vitest";

import type { ExperimentStatistics } from "./experiments";

import { resolveEvaluationCharts } from "./evaluationChartsView";

const pair = (label: string) => ({ label, p0: 1, p1: 2 });
const statistics = (over: { byFocal?: string[]; synthetic?: boolean; } = {}) =>
  ({
    synthetic: over.synthetic,
    h2: { pairs: [pair("legacy")], paired_p0_p1: { by_focal: (over.byFocal ?? []).map(pair) } },
  }) as unknown as ExperimentStatistics;

it("draws nothing without statistics", () => {
  expect(resolveEvaluationCharts(undefined, "full")).toEqual({ kind: "none" });
  expect(resolveEvaluationCharts(undefined, "headline")).toEqual({ kind: "none" });
});

it("picks the headline set or the full suite by variant", () => {
  expect(resolveEvaluationCharts(statistics(), "headline").kind).toBe("headline");
  expect(resolveEvaluationCharts(statistics(), "full").kind).toBe("full");
});

it("captions synthetic ratings only", () => {
  const synthetic = resolveEvaluationCharts(statistics({ synthetic: true }), "full");
  const real = resolveEvaluationCharts(statistics(), "full");
  expect(synthetic.kind === "full" && synthetic.charts.caption).toMatch(/synthetic dry-run/);
  expect(real.kind === "full" && real.charts.caption).toBeUndefined();
});

it("prefers the within-rating pairs and falls back to the legacy pairs", () => {
  const focal = resolveEvaluationCharts(statistics({ byFocal: ["a"] }), "headline");
  const legacy = resolveEvaluationCharts(statistics(), "headline");
  expect(focal.kind === "headline" && focal.charts.h2Pairs.map((p) => p.label)).toEqual(["a"]);
  expect(legacy.kind === "headline" && legacy.charts.h2Pairs.map((p) => p.label)).toEqual(["legacy"]);
});
