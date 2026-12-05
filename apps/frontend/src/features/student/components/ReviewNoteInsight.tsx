import type { ReactNode } from "react";

import { BAND_INSIGHT, ReviewBand } from "../services/reviewNoteBand";

function InsightBox({ children }: { children: ReactNode }) {
  return <div className="rounded-xl border-l-4 border-primary bg-accent px-4 py-2.5">{children}</div>;
}

function InsightLabel({ children }: { children: ReactNode }) {
  return <p className="text-[11px] font-semibold tracking-[0.16em] text-primary uppercase">{children}</p>;
}

function InsightText({ children }: { children: ReactNode }) {
  return <p className="mt-0.5 text-sm text-muted-foreground">{children}</p>;
}

/**
 * Compact per-section "based on your assessment" note: explains how this section
 * was pitched to the student's band (extend / reinforce / remediate). Rendered
 * inside each section of the student reader; never shown in the teacher view.
 */
export function ReviewNoteInsight({ band }: { band: ReviewBand }) {
  const insight = BAND_INSIGHT[band];
  return (
    <InsightBox>
      <InsightLabel>Based on your assessment</InsightLabel>
      <InsightText>
        <span className="font-semibold text-foreground">{insight.title}.</span> {insight.body}
      </InsightText>
    </InsightBox>
  );
}
