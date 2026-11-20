import type { TestScore } from "../types";

export type Trend = "up" | "down" | "level";

const share = (score: TestScore): number | null =>
  score.correct === null || !score.out_of ? null : score.correct / score.out_of;

/** Which way a learner is going: their latest score against the one before; null with fewer than two. */
export function trendOf(recent: TestScore[]): Trend | null {
  const counted = recent.map(share).filter((value): value is number => value !== null);
  if (counted.length < 2) return null;
  const [before, latest] = counted.slice(-2);
  if (Math.abs(latest - before) < 0.05) return "level";
  return latest > before ? "up" : "down";
}

/** A score as "3/10", or "Taken" when it was recorded without counts. */
export const scoreText = (score: Pick<TestScore, "correct" | "out_of">): string =>
  score.correct === null ? "Taken" : `${score.correct}/${score.out_of}`;

/** A score's share for its bar, from 0 to 1; null without counts. */
export const shareOf = share;
