import { expect, it } from "vitest";

import { numbered } from "./numbered";

it("counts from one in list order", () => {
  expect(numbered(["a", "b"])).toEqual([
    { item: "a", number: 1 },
    { item: "b", number: 2 },
  ]);
  expect(numbered([])).toEqual([]);
});
