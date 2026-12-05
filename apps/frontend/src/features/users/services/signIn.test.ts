import { expect, it } from "vitest";

import { realEmail, signInLabel } from "./signIn";

it("says how each kind of account signs in; the server never sends an access code", () => {
  expect(signInLabel({ sign_in_method: "google" })).toBe("Google");
  expect(signInLabel({ sign_in_method: "student_id", sign_in_id: "OBI-0838" })).toBe("Student ID OBI-0838");
  expect(signInLabel({ sign_in_method: "access_code" })).toBe("Access code");
  expect(signInLabel({ sign_in_method: "none" })).toBe("None (study record)");
  expect(signInLabel({ sign_in_method: "other" })).toBe("Other");
});

it("hides the placeholder address of a learner's account", () => {
  expect(realEmail("obi@learners.invalid")).toBeNull();
  expect(realEmail("ada@school.org")).toBe("ada@school.org");
  expect(realEmail(null)).toBeNull();
});
