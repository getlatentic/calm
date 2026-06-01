"use client";

import { useState } from "react";

import { Button } from "@/shared/components/ui/Button";
import { Card, CardContent } from "@/shared/components/ui/Card";
import { ExperimentReplayPanel } from "@/features/experiments/components/ExperimentReplayPanel";
import { ScoreComparisonChart } from "@/features/experiments/components/ScoreComparisonChart";
import type { ExperimentResults } from "@/features/experiments/lib/results";
import { buildReplaySteps } from "@/features/experiments/services/replaySteps";

/**
 * A guided, narrated step-through of the experiment for presenting: the question →
 * H1 conditions → focal learners → H2 personalisation → reproducibility. Each step
 * shows the relevant real data (charts, bands, provenance). Prev/Next navigation.
 */
export function ReplayWalkthrough({
  results,
  onClose,
}: {
  results: ExperimentResults;
  onClose: () => void;
}) {
  const steps = buildReplaySteps(results);
  const [index, setIndex] = useState(0);
  const step = steps[index];
  const atStart = index === 0;
  const atEnd = index === steps.length - 1;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
      <Card padding="lg" className="max-h-[90vh] w-full max-w-3xl space-y-5 overflow-y-auto">
        <div className="flex items-center justify-between">
          <div className="flex gap-1.5">
            {steps.map((s, i) => (
              <span
                key={s.key}
                className={
                  i === index
                    ? "h-2 w-6 rounded-full bg-[color:var(--accent)] transition-all"
                    : "h-2 w-2 rounded-full bg-[color:var(--line)] transition-all"
                }
              />
            ))}
          </div>
          <button
            type="button"
            onClick={onClose}
            className="text-sm font-semibold text-[color:var(--muted)] hover:text-[color:var(--ink)]"
          >
            Close ✕
          </button>
        </div>

        <div className="space-y-2">
          <p className="text-xs font-semibold uppercase tracking-[0.18em] text-[color:var(--accent-deep)]">
            {step.eyebrow}
          </p>
          <h2 className="text-2xl font-semibold tracking-tight text-[color:var(--ink)]">
            {step.title}
          </h2>
          <p className="text-sm leading-relaxed text-[color:var(--muted)]">{step.narration}</p>
        </div>

        {step.series && (
          <ScoreComparisonChart title="" series={step.series} maxScore={step.seriesMax ?? 5} />
        )}

        {step.learnerBands && (
          <CardContent className="space-y-2 rounded-2xl bg-[color:var(--surface-soft)] p-4">
            {step.learnerBands.length === 0 ? (
              <p className="text-sm text-[color:var(--muted)]">No focal learners recorded.</p>
            ) : (
              step.learnerBands.map((row) => (
                <div key={row.learner} className="flex justify-between text-sm">
                  <span className="font-semibold text-[color:var(--ink)]">{row.learner}</span>
                  <span className="text-[color:var(--muted)]">{row.bands}</span>
                </div>
              ))
            )}
          </CardContent>
        )}

        {step.provenance && <ExperimentReplayPanel replay={step.provenance} />}

        <div className="flex items-center justify-between pt-2">
          <Button variant="ghost" onClick={() => setIndex((i) => i - 1)} disabled={atStart}>
            ← Back
          </Button>
          <span className="text-xs text-[color:var(--muted)]">
            {index + 1} / {steps.length}
          </span>
          {atEnd ? (
            <Button onClick={onClose}>Done</Button>
          ) : (
            <Button onClick={() => setIndex((i) => i + 1)}>Next →</Button>
          )}
        </div>
      </Card>
    </div>
  );
}
