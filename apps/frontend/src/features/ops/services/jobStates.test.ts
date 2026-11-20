import { expect, it } from "vitest";

import { canCancelRun, canRedispatchRun, isUnfinished, stateFilter } from "./jobStates";

it("allows acting on a job or run only in the states that permit it", () => {
  expect([isUnfinished("running"), isUnfinished("failed")]).toEqual([true, false]);
  expect([canRedispatchRun("failed"), canRedispatchRun("running")]).toEqual([true, false]);
  expect([canCancelRun("running"), canCancelRun("succeeded")]).toEqual([true, false]);
  expect([stateFilter("all"), stateFilter("failed")]).toEqual([null, "failed"]);
});
