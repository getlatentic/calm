import { expect, it } from "vitest";

import { humanNumber } from "./humanNumber";

it("counts from one", () => {
  expect(humanNumber(0)).toBe(1);
  expect(humanNumber(4)).toBe(5);
});
