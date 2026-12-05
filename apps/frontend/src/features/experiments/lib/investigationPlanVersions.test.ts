import { describe, expect, it } from "vitest";

import type { InvestigationDetail } from "./experiments";

import { planVersionIdsOf } from "./investigationPlanVersions";

const study = (plans: (null | string)[]) =>
  ({ experiments: plans.map((plan_version_id) => ({ plan_version_id })) }) as unknown as InvestigationDetail;

describe("planVersionIdsOf", () => {
  it("is empty before the study has loaded", () => {
    expect(planVersionIdsOf(undefined)).toEqual([]);
  });

  it("keeps only experiments that have a plan, in order", () => {
    expect(planVersionIdsOf(study(["a", null, "b"]))).toEqual(["a", "b"]);
  });
});
