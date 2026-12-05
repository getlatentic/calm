import { blockKey } from "../blocks/blockKey";
import { ContentBlockRenderer } from "../blocks/ContentBlockRenderer";

import { EmptyNote } from "../layout/NoteParts";
import { CellLayout, ColumnLabel, CompareLayout, CompareRow, LabelRow, NarrowLabel } from "./CompareParts";
import { alignSections } from "./compareAlign";
import { ComparePackManifest, ComparePackStep } from "./compare-types";

type LeftColumn = {
  leftLabel: string;
  leftBadge?: string;
  left: ComparePackManifest | null;
};

type RightColumn = {
  rightLabel: string;
  rightBadge?: string;
  right: ComparePackManifest | null;
};

type Backing = {
  /** Set inside a white panel, so the sticky labels are backed by the panel's colour. */
  onSurface?: boolean;
};

type SectionCompareProps = LeftColumn & RightColumn & Backing;

function CellBlocks({ step }: { step: ComparePackStep | null }) {
  if (!step) return <EmptyNote>No section here.</EmptyNote>;
  return (
    <>
      {step.blocks.map((block, index) => (
        <ContentBlockRenderer key={blockKey(block, step.step_id, index)} block={block} />
      ))}
    </>
  );
}

function Cell({ step, label }: { step: ComparePackStep | null; label: string }) {
  return (
    <CellLayout>
      {/* Stacked on a narrow screen, each note names itself; side by side, the sticky row does. */}
      <NarrowLabel>{label}</NarrowLabel>
      <CellBlocks step={step} />
    </CellLayout>
  );
}

/**
 * Two packs compared side by side, aligned section by section (the same lesson objective on
 * each side), so they read like for like. The two labels stay in view while scrolling.
 */
export function SectionCompare({
  leftLabel,
  rightLabel,
  leftBadge,
  rightBadge,
  left,
  right,
  onSurface = false,
}: SectionCompareProps) {
  const rows = alignSections(left, right);
  if (rows.length === 0) return <EmptyNote>Nothing to compare.</EmptyNote>;

  return (
    <CompareLayout>
      <LabelRow onSurface={onSurface}>
        <ColumnLabel text={leftLabel} badge={leftBadge} />
        <ColumnLabel text={rightLabel} badge={rightBadge} />
      </LabelRow>
      {rows.map((row) => (
        <CompareRow key={row.key} title={row.title}>
          <Cell step={row.left} label={leftLabel} />
          <Cell step={row.right} label={rightLabel} />
        </CompareRow>
      ))}
    </CompareLayout>
  );
}
