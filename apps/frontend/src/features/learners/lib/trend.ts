import type { TestScore } from "../types";

export type Trend = "down" | "level" | "up";

const share = (score: Pick<TestScore, "correct" | "out_of">): null | number =>
  score.correct === null || !score.out_of ? null : score.correct / score.out_of;

/**
 * Which way a learner is going across their recent tests: the latest share right against the first;
 * null with fewer than two counted. Across the window, so it agrees with the first-to-latest numbers.
 */
export function trendOf(recent: Pick<TestScore, "correct" | "out_of">[]): null | Trend {
  const counted = recent.map(share).filter((value): value is number => value !== null);
  if (counted.length < 2) {
    return null;
  }
  const first = counted[0];
  const latest = counted[counted.length - 1];
  if (Math.abs(latest - first) < 0.05) {
    return "level";
  }
  return latest > first ? "up" : "down";
}

/** A score's share for its bar, from 0 to 1; null without counts. */
export const shareOf = share;
