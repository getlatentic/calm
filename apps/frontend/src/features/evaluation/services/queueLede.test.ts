import { describe, expect, it } from "vitest";

import { landingLede, queueLede } from "./queueLede";

describe("queueLede", () => {
  it("counts completed items on the landing page", () => {
    expect(landingLede({ total: 10, to_rate: 4 })).toMatch(/^6 of 10 completed\./);
  });

  it("falls back before the queue has loaded", () => {
    expect(landingLede(undefined)).toMatch(/^Everything assigned to you/);
    expect(queueLede(undefined)).toBeUndefined();
  });

  it("counts items still to rate on a lane queue", () => {
    expect(queueLede({ total: 10, to_rate: 4 })).toBe("4 of 10 still to rate.");
  });
});
