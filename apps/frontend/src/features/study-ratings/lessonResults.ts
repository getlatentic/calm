import { ChoiceCount, ConditionMean } from "./types";

/** The five ways a Part 2 comparison could come out, P1's side first. */
export const OUTCOMES = [
  { favoured: "P1", strength: "clearly", label: "P1 clearly better" },
  { favoured: "P1", strength: "slightly", label: "P1 slightly better" },
  { favoured: "neither", strength: null, label: "About the same" },
  { favoured: "P0", strength: "slightly", label: "P0 slightly better" },
  { favoured: "P0", strength: "clearly", label: "P0 clearly better" },
] as const;

/** One condition's mean over every criterion, weighted by how many scores each holds. */
export function overallMeans(means: ConditionMean[]): Map<string, ConditionMean> {
  const totals = new Map<string, { sum: number; n: number }>();
  for (const mean of means) {
    const total = totals.get(mean.condition) ?? { sum: 0, n: 0 };
    totals.set(mean.condition, { sum: total.sum + mean.mean * mean.n, n: total.n + mean.n });
  }
  return new Map(
    [...totals.entries()].map(([condition, { sum, n }]) => [
      condition,
      { condition, criterion_id: "all", mean: sum / n, n },
    ])
  );
}

/** One criterion's comparisons, as a count per outcome in ``OUTCOMES`` order. */
export function outcomeCounts(counts: ChoiceCount[], criterionId: string): number[] {
  const mine = counts.filter((count) => count.criterion_id === criterionId);
  return OUTCOMES.map(
    (outcome) =>
      mine.find(
        (count) => count.favoured === outcome.favoured && count.strength === outcome.strength
      )?.count ?? 0
  );
}
