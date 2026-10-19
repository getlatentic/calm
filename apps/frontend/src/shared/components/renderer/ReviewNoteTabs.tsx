import { useState } from "react";

import { ReviewNoteSection } from "@/shared/types/review-note";

import { ReviewNoteSectionCard } from "./ReviewNoteSectionCard";

/**
 * A revision note for the teacher, one section at a time: a tab for each section, so a long
 * note does not run down the page and the teacher can go straight to the one to check. A note
 * with one section has no tabs.
 */
export function ReviewNoteTabs({
  sections,
  showBand = true,
  capped = false,
}: {
  sections: ReviewNoteSection[];
  showBand?: boolean;
  capped?: boolean;
}) {
  const [chosen, setChosen] = useState(0);
  const index = Math.min(chosen, sections.length - 1);
  const section = sections[index];
  if (!section) {
    return (
      <p className="text-sm text-(--muted)">
        This revision note has no sections yet.
      </p>
    );
  }
  return (
    <div className="space-y-3">
      {sections.length > 1 ? (
        <div
          role="tablist"
          aria-label="Sections"
          className="flex gap-1 overflow-x-auto pb-1"
        >
          {sections.map((tab, tabIndex) => (
            <button
              key={tab.step_id}
              type="button"
              role="tab"
              id={`section-tab-${tabIndex}`}
              aria-selected={tabIndex === index}
              aria-controls="section-panel"
              onClick={() => setChosen(tabIndex)}
              className={`max-w-56 shrink-0 truncate rounded-full px-3 py-1 text-xs font-semibold transition-colors ${
                tabIndex === index
                  ? "bg-(--accent) text-white"
                  : "text-(--ink-2) hover:bg-(--surface-sunken)"
              }`}
            >
              {tabIndex + 1} · {tab.title ?? "Untitled section"}
            </button>
          ))}
        </div>
      ) : null}
      <div
        id="section-panel"
        role="tabpanel"
        aria-labelledby={`section-tab-${index}`}
      >
        <ReviewNoteSectionCard
          section={section}
          index={index}
          showBand={showBand}
          capped={capped}
        />
      </div>
    </div>
  );
}
