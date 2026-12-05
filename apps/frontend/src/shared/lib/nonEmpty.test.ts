import { expect, it } from "vitest";

import { nonEmpty } from "./nonEmpty";

it("keeps text and drops what is missing or empty", () => {
  expect(nonEmpty("a")).toBe("a");
  expect(nonEmpty(" ")).toBe(" ");
  expect(nonEmpty("")).toBeUndefined();
  expect(nonEmpty(null)).toBeUndefined();
  expect(nonEmpty(undefined)).toBeUndefined();
});
