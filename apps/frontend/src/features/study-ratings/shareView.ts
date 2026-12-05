import type { InstrumentCriterion, LessonResults } from "./types";

import { outcomeCounts } from "./lessonResults";
import { type Share, shareOf } from "./proportions";

export const formatPercent = (share: Share): string => `${share.percent.toFixed(1)}%`;

export type SideView = { clearly: number; share: Share; showClearly: boolean };

/** One side of a comparison: its share of all comparisons, and how many were clear. */
export function sideView(clearly: number, slightly: number, of: number): SideView {
  const chosen = clearly + slightly;
  return { share: shareOf(chosen, of), clearly, showClearly: chosen > 0 };
}

export type Part2Row = { id: string; name: string; p0: SideView; p1: SideView; same: Share; };

/** Part 2: each criterion's comparisons split by the note preferred. */
export function part2Rows(results: LessonResults, criteria: readonly InstrumentCriterion[]): Part2Row[] {
  return criteria.map((criterion) => {
    const counts = outcomeCounts(results.part_2, criterion.id);
    const [p1Clearly, p1Slightly, same, p0Slightly, p0Clearly] = counts;
    const total = counts.reduce((sum, count) => sum + count, 0);
    return {
      id: criterion.id,
      name: criterion.name,
      p1: sideView(p1Clearly, p1Slightly, total),
      same: shareOf(same, total),
      p0: sideView(p0Clearly, p0Slightly, total),
    };
  });
}
