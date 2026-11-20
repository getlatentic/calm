import { expect, it, vi } from "vitest";

vi.mock("@/features/experiments/hooks/useExperiments", () => ({ useExperiments: () => ({ data: [] }) }));

import { signInLabel } from "./UsersPage";

it("says how each kind of account signs in", () => {
  expect(signInLabel("google|1098765")).toBe("Google");
  expect(signInLabel("learner|OBI-0838")).toBe("Student ID OBI-0838");
  expect(signInLabel("code|admin")).toBe("Access code: admin");
});
