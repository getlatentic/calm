"use client";

import { ConditionScoreSeries } from "../lib/results";

type ScoreComparisonChartProps = {
  title: string;
  /** The condition series to compare (already ordered, e.g. C0..C3 or P0/P1). */
  series: ConditionScoreSeries[];
  /** Max score on the rating scale (5 for H1, 4 for H2) — sets the bar baseline. */
  maxScore: number;
};

/**
 * A lightweight CSS bar chart comparing mean rater overall-score across conditions.
 * No charting dependency: each bar is a flex row sized as a fraction of maxScore,
 * so it inherits the design tokens and stays under the LOC budget.
 */
export function ScoreComparisonChart({ title, series, maxScore }: ScoreComparisonChartProps) {
  const hasData = series.some((entry) => entry.mean_overall !== null);
  return (
    <div className="space-y-3">
      <div className="flex items-baseline justify-between">
        <h3 className="text-sm font-semibold text-[color:var(--ink)]">{title}</h3>
        <span className="text-xs text-[color:var(--muted)]">mean rater score · /{maxScore}</span>
      </div>
      {!hasData ? (
        <p className="text-sm text-[color:var(--muted)]">No rater scores yet.</p>
      ) : (
        <div className="space-y-2">
          {series.map((entry) => {
            const value = entry.mean_overall ?? 0;
            const pct = Math.max(0, Math.min(100, (value / maxScore) * 100));
            return (
              <div key={entry.condition_code} className="flex items-center gap-3">
                <span className="w-10 shrink-0 text-xs font-semibold text-[color:var(--ink)]">
                  {entry.condition_code}
                </span>
                <div className="relative h-6 flex-1 overflow-hidden rounded-full bg-[color:var(--surface-soft)]">
                  <div
                    className="flex h-full items-center justify-end rounded-full bg-[color:var(--accent)] px-2 text-[11px] font-semibold text-white transition-all duration-500"
                    style={{ width: `${pct}%` }}
                  >
                    {entry.mean_overall !== null ? entry.mean_overall.toFixed(2) : ""}
                  </div>
                </div>
                <span className="w-16 shrink-0 text-right text-[11px] text-[color:var(--muted)]">
                  n={entry.n_ratings}
                </span>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
