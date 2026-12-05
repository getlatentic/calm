import { describe, expect, it } from "vitest";

import { CameraError, failureOf } from "./cameraError";

function named(name: string): Error {
  const error = new Error("boom");
  error.name = name;
  return error;
}

describe("failureOf", () => {
  it("keeps a CameraError as it is", () => {
    const original = new CameraError("timeout", "slow");
    expect(failureOf(original)).toBe(original);
  });

  it.each([
    ["NotAllowedError", "denied"],
    ["SecurityError", "denied"],
    ["NotFoundError", "no_camera"],
    ["OverconstrainedError", "no_camera"],
    ["AbortError", "failed"],
  ])("reads %s as %s", (name, reason) => {
    expect(failureOf(named(name)).reason).toBe(reason);
  });

  it("reads a thrown string as a failure with that message", () => {
    const error = failureOf("no luck");
    expect(error.reason).toBe("failed");
    expect(error.message).toBe("no luck");
  });
});
