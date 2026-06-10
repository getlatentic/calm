"use client";

import { BAND_INSIGHT, ReviewBand } from "../services/reviewNoteBand";

/**
 * The "based on your assessment" insight banner at the top of a student's review
 * note: explains why this note was pitched the way it was (extend / reinforce /
 * remediate) and what it will help them do.
 */
export function ReviewNoteInsight({ band }: { band: ReviewBand }) {
  const insight = BAND_INSIGHT[band];
  return (
    <section className="rounded-2xl border border-(--accent)/30 bg-(--accent-soft) p-5">
      <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-(--accent-deep)">
        Based on your assessment
      </p>
      <h2 className="mt-1 text-lg font-semibold text-(--ink)">{insight.title}</h2>
      <p className="mt-1 text-sm text-(--ink-2)">{insight.body}</p>
    </section>
  );
}
