import { describe, expect, it } from "vitest";

import { apiErrorDetail } from "./errorDetail";

describe("apiErrorDetail", () => {
  it("reads the detail the API refused a request with", () => {
    const refused = new Error(JSON.stringify({ detail: "You have used today's 20 asks." }));

    expect(apiErrorDetail(refused)).toBe("You have used today's 20 asks.");
  });

  it("joins validation errors with where each one is", () => {
    const body = { detail: { errors: [{ message: "Required", path: ["body", "text"] }] } };

    expect(apiErrorDetail(new Error(JSON.stringify(body)))).toBe("Required (body › text)");
  });

  it("is null when the body is not the API's", () => {
    expect(apiErrorDetail(new Error("Request failed: 502"))).toBeNull();
    expect(apiErrorDetail(undefined)).toBeNull();
  });
});
