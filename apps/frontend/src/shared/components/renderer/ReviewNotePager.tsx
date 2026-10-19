import { useState } from "react";

import { Button } from "@/shared/components/ui/Button";
import { ReviewNoteSection } from "@/shared/types/review-note";

import { ReviewNoteSectionCard } from "./ReviewNoteSectionCard";

/**
 * A revision note for the teacher, one section at a time: "Section X of Y" with Previous and
 * Next, as the student reader pages it. A note of one section has no controls.
 */
export function ReviewNotePager({
  sections,
  showBand = true,
  capped = false,
}: {
  sections: ReviewNoteSection[];
  showBand?: boolean;
  capped?: boolean;
}) {
  const [chosen, setChosen] = useState(0);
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
    <div className="space-y-3">
      {paged ? (
        <p className="text-xs font-semibold text-(--muted)">
          Section {index + 1} of {total}
        </p>
      ) : null}
      <ReviewNoteSectionCard
        section={section}
        index={index}
        showBand={showBand}
        capped={capped}
      />
      {paged ? (
        <div className="flex items-center justify-between gap-3">
          <Button
            variant="outline"
            onClick={() => setChosen(Math.max(index - 1, 0))}
            disabled={index === 0}
          >
            Previous
          </Button>
          <Button
            variant="primary"
            onClick={() => setChosen(Math.min(index + 1, total - 1))}
            disabled={index === total - 1}
          >
            Next
          </Button>
        </div>
      ) : null}
    </div>
  );
}
