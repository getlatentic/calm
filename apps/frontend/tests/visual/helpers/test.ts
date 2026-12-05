import { test as base, expect } from "@playwright/test";

const FIXED_NOW = new Date("2026-12-04T12:00:00Z");
const READ_METHODS = new Set(["GET", "HEAD", "OPTIONS"]);

/** A fixed pseudo-random sequence, so anything the app shuffles lands in the same place. */
const SEEDED_RANDOM = `(() => {
  let seed = 12345;
  Math.random = () => {
    seed = (seed * 1664525 + 1013904223) % 4294967296;
    return seed / 4294967296;
  };
})();`;

/**
 * `page` with a frozen clock and random sequence. Any request that is not a read is aborted and
 * fails the test, so the suite cannot change data in the backend it points at.
 */
export const test = base.extend({
  page: async ({ page }, provide) => {
    const refused: string[] = [];
    await page.clock.setFixedTime(FIXED_NOW);
    await page.addInitScript(SEEDED_RANDOM);
    await page.route("**/*", (route) => {
      const request = route.request();
      if (READ_METHODS.has(request.method())) {
        return route.fallback();
      }
      refused.push(`${request.method()} ${request.url()}`);
      return route.abort();
    });
    await provide(page);
    expect(refused, "requests that would write").toEqual([]);
  },
});

export { expect };
