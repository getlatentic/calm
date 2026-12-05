import { describe, expect, it } from "vitest";

import { seeded } from "./random";

const draws = (seed: number, count: number): number[] => {
  const next = seeded(seed);
  return Array.from({ length: count }, () => next());
};

describe("seeded random", () => {
  it("gives the same draws for the same seed and different draws for another", () => {
    expect(draws(5, 20)).toEqual(draws(5, 20));
    expect(draws(5, 20)).not.toEqual(draws(6, 20));
  });

  it("stays strictly between 0 and 1", () => {
    [0, 1, 7, 2 ** 31 - 1, 2 ** 32 - 1, -3, 1.5].forEach((seed) => {
      draws(seed, 500).forEach((value) => {
        expect(value).toBeGreaterThan(0);
        expect(value).toBeLessThan(1);
      });
    });
  });

  it("starts well spread for small neighbouring seeds", () => {
    const firsts = [1, 2, 3, 4].map((seed) => draws(seed, 1)[0] ?? 0);
    expect(Math.min(...firsts)).toBeGreaterThan(0.001);
  });

  it("spreads draws evenly across ten buckets", () => {
    const buckets = Array.from({ length: 10 }, () => 0);
    draws(42, 10_000).forEach((value) => {
      const bucket = Math.floor(value * 10);
      buckets[bucket] = (buckets[bucket] ?? 0) + 1;
    });
    buckets.forEach((count) => expect(count).toBeGreaterThan(800));
  });
});
