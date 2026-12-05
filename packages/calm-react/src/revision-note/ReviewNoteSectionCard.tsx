import { ReactNode } from "react";

import { blockKey } from "../blocks/blockKey";
import { ContentBlockRenderer } from "../blocks/ContentBlockRenderer";
import { Tag } from "../controls/Tag";
import { SectionLabel } from "../layout/NoteParts";
import { humanNumber } from "../lib/humanNumber";
import {
  BandInsight,
  BlockStack,
  CardHeader,
  CardHeading,
  CardTitle,
  NoBlocksNote,
  SectionCardLayout,
} from "./NoteCardParts";
import { ReviewNoteSection } from "./review-note";

function SectionBlocks({ section, capped }: { capped: boolean; section: ReviewNoteSection }) {
  const hasBlocks = section.blocks.length > 0;
  if (!hasBlocks) {
    return <NoBlocksNote>No content blocks in this section.</NoBlocksNote>;
  }
  return (
    <BlockStack capped={capped}>
      {section.blocks.map((block, blockIndex) => (
        <ContentBlockRenderer key={blockKey(block, section.step_id, blockIndex)} block={block} />
      ))}
    </BlockStack>
  );
}

/**
 * One review-note section as a card — "Section N", its title, and its
 * learner-facing content blocks spaced for reading. Shared by the all-at-once
 * teacher view and the paged student reader so they render identically.
 *
 * The personalisation band is per-section: the teacher view shows it as a raw
 * badge (`showBand`); the student view passes `bandInsight` to render a friendly
 * "based on your assessment" note for this section instead.
 *
 * ``capped`` limits the content's height so a long section scrolls in its card instead of
 * pushing the next one far down the page.
 */
export function ReviewNoteSectionCard({
  section,
  index,
  showBand = true,
  bandInsight,
  capped = false,
}: {
  bandInsight?: ReactNode;
  /** Cap the section's height so a long one scrolls inside its card. */
  capped?: boolean;
  index: number;
  section: ReviewNoteSection;
  showBand?: boolean;
}) {
  const title = section.title ?? "Untitled section";
  const hasBand = Boolean(showBand && section.personalisation_band);
  const hasInsight = Boolean(bandInsight);
  return (
    <SectionCardLayout capped={capped}>
      <CardHeader>
        <CardHeading>
          <SectionLabel>Section {humanNumber(index)}</SectionLabel>
          <CardTitle>{title}</CardTitle>
        </CardHeading>
        {hasBand && <Tag>{section.personalisation_band}</Tag>}
      </CardHeader>

      {hasInsight && <BandInsight>{bandInsight}</BandInsight>}

      <SectionBlocks capped={capped} section={section} />
    </SectionCardLayout>
  );
}
