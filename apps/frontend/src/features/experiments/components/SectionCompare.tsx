"use client";

import { ContentBlockRenderer } from "@/features/lesson-plan/components/renderer/ContentBlockRenderer";
import { Badge } from "@/shared/components/ui/Badge";

import { alignSections } from "../lib/compareAlign";
import { ComparePackManifest, ComparePackStep } from "../lib/experiments";

type SectionCompareProps = {
  leftLabel: string;
  rightLabel: string;
  leftBadge?: string;
  rightBadge?: string;
  left: ComparePackManifest | null;
  right: ComparePackManifest | null;
};

function Cell({ step }: { step: ComparePackStep | null }) {
  if (!step) {
    return <p className="p-4 text-xs italic text-(--muted)">No section here.</p>;
  }
  return (
    <div className="space-y-3 p-4">
      {step.blocks.map((block, index) => (
        <ContentBlockRenderer key={block.id ?? `${step.step_id}-${index}`} block={block} />
      ))}
    </div>
  );
}

/**
 * Two packs compared side by side, aligned section-by-section (same lesson objective
 * left + right), so you can read like-for-like — the grounding/personalisation
 * difference shows up row by row. Sticky condition headers; wide readable columns.
 */
export function SectionCompare({
  leftLabel,
  rightLabel,
  leftBadge,
  rightBadge,
  left,
  right,
}: SectionCompareProps) {
  const rows = alignSections(left, right);
  if (rows.length === 0) {
    return (
      <p className="rounded-2xl border border-dashed border-(--line) bg-white/60 p-6 text-center text-sm text-(--muted)">
        No content to compare for this selection.
      </p>
    );
  }

  return (
    <div className="overflow-hidden rounded-2xl border border-(--line)">
      <div className="sticky top-0 z-10 grid grid-cols-2 border-b border-(--line) bg-white/95 backdrop-blur">
        <div className="flex items-center gap-2 p-3">
          <span className="text-sm font-semibold text-(--ink)">{leftLabel}</span>
          {leftBadge ? <Badge variant="outline">{leftBadge}</Badge> : null}
        </div>
        <div className="flex items-center gap-2 border-l border-(--line) bg-stone-50 p-3">
          <span className="text-sm font-semibold text-(--ink)">{rightLabel}</span>
          {rightBadge ? <Badge variant="accent">{rightBadge}</Badge> : null}
        </div>
      </div>

      {rows.map((row) => (
        <div key={row.key} className="border-b border-(--line) last:border-b-0">
          <div className="flex items-center gap-2 bg-(--panel) px-3 py-1.5">
            <span className="text-xs font-semibold uppercase tracking-wide text-(--muted)">
              {row.title}
            </span>
            {row.objectiveId ? (
              <span className="text-[11px] text-(--muted)">{row.objectiveId}</span>
            ) : null}
          </div>
          <div className="grid grid-cols-2">
            <Cell step={row.left} />
            <div className="border-l border-(--line) bg-stone-50/40">
              <Cell step={row.right} />
            </div>
          </div>
        </div>
      ))}
    </div>
  );
}
