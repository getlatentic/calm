import { describe, expect, it } from "vitest";

import { resolveRaterQueueAccess } from "./raterQueueAccess";

const session = { rater_id: "r1", display_name: "Rater" };

describe("resolveRaterQueueAccess", () => {
  it("waits for hydration even when a session exists", () => {
    expect(resolveRaterQueueAccess(false, session)).toBe("pending");
    expect(resolveRaterQueueAccess(false, null)).toBe("pending");
  });

  it("then splits on whether a rater is signed in", () => {
    expect(resolveRaterQueueAccess(true, session)).toBe("signedIn");
    expect(resolveRaterQueueAccess(true, null)).toBe("signedOut");
  });
});
