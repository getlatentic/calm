import { expect, it } from "vitest";

import { sortedUnique } from "./sortedText";

it("lists each value once, in name order", () => {
  expect(sortedUnique(["C3", "C0", "C3", "C1"])).toEqual(["C0", "C1", "C3"]);
  expect(sortedUnique(new Set<string>())).toEqual([]);
});
