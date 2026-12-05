import { expect, it } from "vitest";

import { stepMarkOf } from "./stepMark";

it("marks the step being changed now as revising, even when it also changed", () => {
  expect(stepMarkOf("s1", "s1", new Set(["s1"]))).toBe("revising");
});

it("marks a step changed in the latest version as changed", () => {
  expect(stepMarkOf("s2", "s1", new Set(["s2"]))).toBe("changed");
});

it("leaves every other step unmarked", () => {
  expect(stepMarkOf("s3", null, undefined)).toBeUndefined();
  expect(stepMarkOf("s3", "s1", new Set(["s2"]))).toBeUndefined();
});
