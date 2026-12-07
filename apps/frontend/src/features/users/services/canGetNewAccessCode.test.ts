import { describe, expect, it } from "vitest";

import type { UserSummary } from "../types";

import { canGetNewAccessCode } from "./canGetNewAccessCode";

const user = (sign_in_method: UserSummary["sign_in_method"]) => ({ sign_in_method }) as UserSummary;

describe("canGetNewAccessCode", () => {
  it("offers a new code only to an account that signs in with one", () => {
    expect(canGetNewAccessCode(user("access_code"))).toBe(true);
    expect(canGetNewAccessCode(user("google"))).toBe(false);
    expect(canGetNewAccessCode(user("student_id"))).toBe(false);
    expect(canGetNewAccessCode(user("none"))).toBe(false);
  });
});
