import { Pager } from "../controls/Pager";
import { ReviewNoteSection } from "./review-note";
import { ReviewNoteSectionCard } from "./ReviewNoteSectionCard";

/** A revision note for the teacher, one section at a time, with Previous and Next. */
export function ReviewNotePager({
  sections,
  showBand = true,
  capped = false,
  section,
  onSectionChange,
}: {
  capped?: boolean;
  onSectionChange?: (index: number) => void;
  /** The section shown, when the page keeps it; else the pager keeps its own. */
  section?: number;
  sections: ReviewNoteSection[];
  showBand?: boolean;
}) {
  if (sections.length === 0) {
    return (
      <p className="text-sm text-muted-foreground">
        This revision note has no sections yet.
      </p>
    );
  }
  return (
    <Pager
      count={sections.length}
      index={section}
      label="Section"
      onIndexChange={onSectionChange}
    >
      {(index) => (
        <ReviewNoteSectionCard
          capped={capped}
          index={index}
          section={sections[index]}
          showBand={showBand}
        />
      )}
    </Pager>
  );
}
