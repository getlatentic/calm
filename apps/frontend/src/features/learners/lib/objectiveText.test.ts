import { expect, it } from "vitest";

import { objectiveShort } from "./objectiveText";

it("drops the opening every objective shares, and leaves others as written", () => {
  expect(objectiveShort("Students will be able to estimate distances between two points.")).toBe(
    "Estimate distances between two points.",
  );
  expect(objectiveShort("learners should be able to add fractions")).toBe("Add fractions");
  expect(objectiveShort("Compare fractions")).toBe("Compare fractions");
});
