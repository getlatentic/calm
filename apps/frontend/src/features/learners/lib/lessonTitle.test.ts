import { expect, it } from "vitest";

import { lessonShort, weekOf } from "./lessonTitle";

it("drops the class, week and session a plan's title opens with", () => {
  expect(lessonShort("JSS1 Mathematics Week 10 Session 1: Estimation of dimensions and distances")).toBe(
    "Estimation of dimensions and distances",
  );
  expect(lessonShort("Mixed fractions")).toBe("Mixed fractions");
});

it("finds the week a lesson's title names", () => {
  expect(weekOf("JSS1 Mathematics Week 3 Session 2: LCM")).toBe("3");
  expect(weekOf("Mixed fractions")).toBeNull();
});
