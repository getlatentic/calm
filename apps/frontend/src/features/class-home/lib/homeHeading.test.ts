import { expect, it } from "vitest";

import { homeSubtitle } from "./homeHeading";

it("joins the class and its term", () => {
  expect(homeSubtitle("JSS 1 Maths", "Term 2")).toBe("JSS 1 Maths, Term 2");
});

it("leaves out what is missing", () => {
  expect(homeSubtitle("JSS 1 Maths", null)).toBe("JSS 1 Maths");
  expect(homeSubtitle("", "Term 2")).toBe("Term 2");
});
