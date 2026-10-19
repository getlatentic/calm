import { useState } from "react";

import { Button } from "@/shared/components/ui/Button";
import { ReviewNoteSection } from "@/shared/types/review-note";

import { ReviewNoteSectionCard } from "./ReviewNoteSectionCard";

/**
 * A revision note for the teacher, one section at a time: "Section X of Y" with Previous and
 * Next above the section, so they stay in reach however long it is. A note of one section has no controls.
 */
export function ReviewNotePager({
  sections,
  showBand = true,
  capped = false,
  section: controlled,
  onSectionChange,
}: {
  sections: ReviewNoteSection[];
  showBand?: boolean;
  capped?: boolean;
  /** The section shown, when the page keeps it; else the pager keeps its own. */
  section?: number;
  onSectionChange?: (index: number) => void;
}) {
  const [kept, setKept] = useState(0);
  const chosen = controlled ?? kept;
  const setChosen = (next: number) => {
    setKept(next);
    onSectionChange?.(next);
  };
  const total = sections.length;
  const index = Math.min(chosen, total - 1);
  const section = sections[index];
  if (!section) {
    return (
      <p className="text-sm text-(--muted)">
        This revision note has no sections yet.
      </p>
    );
  }
  const paged = total > 1;
  return (
    <div className="flex min-h-0 flex-1 flex-col gap-3">
      {paged ? (
        <div className="flex shrink-0 items-center justify-between gap-3">
          <p className="text-xs font-semibold text-(--muted)">
            Section {index + 1} of {total}
          </p>
          <div className="flex gap-2">
            <Button
              size="sm"
              variant="outline"
              onClick={() => setChosen(Math.max(index - 1, 0))}
              disabled={index === 0}
            >
              Previous
            </Button>
            <Button
              size="sm"
              variant="primary"
              onClick={() => setChosen(Math.min(index + 1, total - 1))}
              disabled={index === total - 1}
            >
              Next
            </Button>
          </div>
        </div>
      ) : null}
      <ReviewNoteSectionCard
        section={section}
        index={index}
        showBand={showBand}
        capped={capped}
      />
    </div>
  );
}
