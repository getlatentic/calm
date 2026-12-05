import { describe, expect, it } from "vitest";

import type { ExperimentExecution } from "./experiments";

import { resultsSummary } from "./resultsSummary";

const execution = (over: Record<string, unknown>) => over as unknown as ExperimentExecution;

describe("resultsSummary", () => {
  it("counts runs by status", () => {
    const summary = resultsSummary(
      execution({ condition_runs: [{ status: "succeeded" }, { status: "failed" }, { status: "succeeded" }] }),
    );
    expect(summary.statusCounts).toEqual({ succeeded: 2, failed: 1 });
    expect(summary).toMatchObject({ runCount: 3, hasRuns: true });
  });

  it("counts nothing for missing lists", () => {
    expect(resultsSummary(execution({}))).toEqual({
      runCount: 0,
      focalCaseCount: 0,
      packetCount: 0,
      hasRuns: false,
      statusCounts: {},
    });
  });

  it("counts focal cases and packets", () => {
    const summary = resultsSummary(execution({ focal_cases: [{}, {}], packets: [{}] }));
    expect(summary).toMatchObject({ focalCaseCount: 2, packetCount: 1 });
  });
});
