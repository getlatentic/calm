import { expect, it } from "vitest";

import { realEmail, signInLabel } from "./signIn";

it("says how each kind of account signs in", () => {
  expect(signInLabel("google|1098765")).toBe("Google");
  expect(signInLabel("learner|OBI-0838")).toBe("Student ID OBI-0838");
  expect(signInLabel("code|admin")).toBe("Access code: admin");
});

it("hides the placeholder address of a learner's account", () => {
  expect(realEmail("obi@learners.invalid")).toBeNull();
  expect(realEmail("ada@school.org")).toBe("ada@school.org");
  expect(realEmail(null)).toBeNull();
});
