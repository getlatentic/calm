import { blockKey } from "../blocks/blockKey";
import { ContentBlockRenderer } from "../blocks/ContentBlockRenderer";
import { EmptyNote } from "../layout/NoteParts";
import { ComparePackManifest, ComparePackStep } from "./compare-types";
import { alignSections } from "./compareAlign";
import { CellLayout, ColumnLabel, CompareLayout, CompareRow, LabelRow, NarrowLabel } from "./CompareParts";

type LeftColumn = {
  left: ComparePackManifest | null;
  leftBadge?: string;
  leftLabel: string;
};

type RightColumn = {
  right: ComparePackManifest | null;
  rightBadge?: string;
  rightLabel: string;
};

type Backing = {
  /** Set inside a white panel, so the sticky labels are backed by the panel's colour. */
  onSurface?: boolean;
};

type SectionCompareProps = Backing & LeftColumn & RightColumn;

function CellBlocks({ step }: { step: ComparePackStep | null }) {
  if (!step) {
    return <EmptyNote>No section here.</EmptyNote>;
  }
  return (
    <>
      {step.blocks.map((block, index) => (
        <ContentBlockRenderer key={blockKey(block, step.step_id, index)} block={block} />
      ))}
    </>
  );
}

function Cell({ step, label }: { label: string; step: ComparePackStep | null }) {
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
  if (rows.length === 0) {
    return <EmptyNote>Nothing to compare.</EmptyNote>;
  }

  return (
    <CompareLayout>
      <LabelRow onSurface={onSurface}>
        <ColumnLabel badge={leftBadge} text={leftLabel} />
        <ColumnLabel badge={rightBadge} text={rightLabel} />
      </LabelRow>
      {rows.map((row) => (
        <CompareRow key={row.key} title={row.title}>
          <Cell label={leftLabel} step={row.left} />
          <Cell label={rightLabel} step={row.right} />
        </CompareRow>
      ))}
    </CompareLayout>
  );
}
