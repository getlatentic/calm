import { expect, it } from "vitest";

import { planStateOf } from "./planStateOf";

it("is approved once a version is approved, even while a newer draft waits", () => {
  expect(planStateOf("v1", true)).toBe("approved");
});

it("is a draft while a plan waits for review", () => {
  expect(planStateOf(null, true)).toBe("draft");
});

it("is none without a plan", () => {
  expect(planStateOf(null, false)).toBe("none");
});
