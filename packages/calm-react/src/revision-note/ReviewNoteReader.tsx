import type { ReactNode } from "react";

import { isFirstIndex, isLastIndex, nextIndex, previousIndex } from "../controls/pageIndex";
import { StepButton } from "../controls/StepButton";
import { useKeptIndex } from "../controls/useKeptIndex";
import { EmptyNote } from "../layout/NoteParts";
import { ProgressDot, ProgressDots, ProgressText, ReaderControls, ReaderLayout, ReaderProgress } from "./NoteCardParts";
import { dotState } from "./progressDots";
import { bandInsightFor, sectionProgressText } from "./readerText";
import { ReviewNoteSection } from "./review-note";
import { ReviewNoteSectionCard } from "./ReviewNoteSectionCard";

function ForwardButton({ last, onDone, onNext }: { last: boolean; onDone?: () => void; onNext: () => void }) {
  const doneUnavailable = !onDone;
  if (!last) {
    return (
      <StepButton variant="forward" onClick={onNext}>
        Next
      </StepButton>
    );
  }
  return (
    <StepButton disabled={doneUnavailable} variant="forward" onClick={onDone}>
      Done
    </StepButton>
  );
}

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
  onDone?: () => void;
  onSectionChange?: (index: number) => void;
  renderBandInsight?: (band: string) => ReactNode;
  /** The section shown, when the page keeps it. */
  section?: number;
  sections: ReviewNoteSection[];
  showBand?: boolean;
}) {
  const total = sections.length;
  const { index, goTo } = useKeptIndex({ count: total, controlled, onChange: onSectionChange });
  const current = sections.at(index);
  if (!current) return <EmptyNote>This revision note has no sections yet.</EmptyNote>;

  const atFirst = isFirstIndex(index);
  const atLast = isLastIndex(index, total);
  const bandInsight = bandInsightFor(renderBandInsight, current.personalisation_band);

  return (
    <ReaderLayout>
      <ReaderProgress>
        <ProgressText>{sectionProgressText(index, total)}</ProgressText>
        <ProgressDots>
          {sections.map((dot, dotIndex) => (
            <ProgressDot key={dot.step_id} state={dotState(dotIndex, index)} />
          ))}
        </ProgressDots>
      </ReaderProgress>

      <ReviewNoteSectionCard
        bandInsight={bandInsight}
        index={index}
        section={current}
        showBand={showBand}
      />

      <ReaderControls>
        <StepButton disabled={atFirst} variant="back" onClick={() => goTo(previousIndex(index))}>
          Previous
        </StepButton>
        <ForwardButton last={atLast} onDone={onDone} onNext={() => goTo(nextIndex(index, total))} />
      </ReaderControls>
    </ReaderLayout>
  );
}
