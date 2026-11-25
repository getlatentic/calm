import { ReactNode, useState } from "react";

import { StepButton } from "../controls/StepButton";
import { ReviewNoteSection } from "./review-note";

import { ReviewNoteSectionCard } from "./ReviewNoteSectionCard";

/**
 * Paged reader for a revision note: shows one section card at a time with
 * Previous / Next, a "Section X of Y" indicator and progress dots — the slider
 * the old pack runner had, over the shared section card. The last section's
 * forward button reads "Done" and calls `onDone` (e.g. back to the lesson).
 *
 * `renderBandInsight` lets the caller render a per-section "based on your
 * assessment" note from that section's band (student reader).
 *
 * The page can keep the section (`section`, `onSectionChange`), for example to
 * send the learner back to one; otherwise the reader keeps its own.
 */
export function ReviewNoteReader({
  sections,
  showBand = false,
  onDone,
  renderBandInsight,
  section: controlled,
  onSectionChange,
}: {
  sections: ReviewNoteSection[];
  showBand?: boolean;
  onDone?: () => void;
  renderBandInsight?: (band: string) => ReactNode;
  /** The section shown, when the page keeps it. */
  section?: number;
  onSectionChange?: (index: number) => void;
}) {
  const [kept, setKept] = useState(0);
  const total = sections.length;
  const index = Math.max(0, Math.min(controlled ?? kept, total - 1));
  const setIndex = (update: (current: number) => number) => {
    const next = update(index);
    setKept(next);
    onSectionChange?.(next);
  };
  const current = sections[index];
  const isLast = index >= total - 1;

  if (!current) {
    return (
      <p className="text-sm text-muted-foreground">
        This revision note has no sections yet.
      </p>
    );
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-3">
        <span className="text-xs font-semibold text-muted-foreground">
          Section {index + 1} of {total}
        </span>
        <div className="flex flex-wrap gap-1.5" aria-hidden>
          {sections.map((dot, dotIndex) => (
            <span
              key={dot.step_id}
              className={`h-2.5 w-2.5 rounded-full ${
                dotIndex === index
                  ? "bg-primary"
                  : dotIndex < index
                    ? "bg-primary/40"
                    : "bg-border"
              }`}
            />
          ))}
        </div>
      </div>

      <ReviewNoteSectionCard
        section={current}
        index={index}
        showBand={showBand}
        bandInsight={
          renderBandInsight && current.personalisation_band
            ? renderBandInsight(current.personalisation_band)
            : undefined
        }
      />

      <div className="flex items-center justify-between gap-3">
        <StepButton
          variant="back"
          onClick={() => setIndex((prev) => Math.max(prev - 1, 0))}
          disabled={index === 0}
        >
          Previous
        </StepButton>
        {isLast ? (
          <StepButton variant="forward" onClick={onDone} disabled={!onDone}>
            Done
          </StepButton>
        ) : (
          <StepButton
            variant="forward"
            onClick={() => setIndex((prev) => Math.min(prev + 1, total - 1))}
          >
            Next
          </StepButton>
        )}
      </div>
    </div>
  );
}
