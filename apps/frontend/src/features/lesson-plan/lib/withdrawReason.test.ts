import { expect, it } from "vitest";

import { MIN_REASON, reasonIsTooShort, reasonTextOf } from "./withdrawReason";

it("keeps the reason without surrounding blanks", () => {
  expect(reasonTextOf("  wrong week \n")).toBe("wrong week");
});

it("counts a reason as long enough from the minimum length, ignoring blanks", () => {
  expect(reasonIsTooShort("a".repeat(MIN_REASON - 1))).toBe(true);
  expect(reasonIsTooShort("a".repeat(MIN_REASON))).toBe(false);
  expect(reasonIsTooShort(`  ${"a".repeat(MIN_REASON - 1)}  `)).toBe(true);
});
