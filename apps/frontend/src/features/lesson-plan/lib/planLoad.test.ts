import { expect, it } from "vitest";

import type { PlanGenerationResponse } from "../hooks/usePlanGenerator";

import { planLoadOf } from "./planLoad";

const plan = { plan_id: "LP-1" } as PlanGenerationResponse;

it("shows a plan that is there, even while it is fetched again or an earlier fetch failed", () => {
  expect(planLoadOf(plan, true, true)).toEqual({ kind: "ready", plan });
});

it("says the load failed before it says the plan is missing", () => {
  expect(planLoadOf(null, true, false)).toEqual({ kind: "failed" });
  expect(planLoadOf(undefined, true, true)).toEqual({ kind: "failed" });
});

it("waits while the plan is coming, and calls it missing only once nothing is coming", () => {
  expect(planLoadOf(null, false, true)).toEqual({ kind: "loading" });
  expect(planLoadOf(null, false, false)).toEqual({ kind: "missing" });
});
