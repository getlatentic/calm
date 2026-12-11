import type { OnContentLink } from "../text/MarkdownLink";

import { RichText } from "../text/RichText";
import { withoutInternalIds } from "./revisionSummaryText";

const BLOCKS =
  "prose prose-sm max-w-none prose-headings:mb-1 prose-headings:mt-3 prose-headings:text-sm prose-headings:font-semibold";

/**
 * What a revision changed, as markdown with its maths drawn, and no internal ids. A one-line
 * summary runs inline; with `blocks`, paragraphs, headings and lists keep their shape, as a
 * longer message needs. A link to content the agent saved goes to `onContentLink`.
 */
export function RevisionSummary({
  text,
  className = "",
  blocks = false,
  onContentLink,
}: {
  blocks?: boolean;
  className?: string;
  onContentLink?: OnContentLink;
  text: string;
}) {
  const shape = blocks ? BLOCKS : "prose max-w-none [&_p]:inline";
  return (
    <div className={`${shape} ${className}`}>
      <RichText breaks={false} tables={blocks} text={withoutInternalIds(text)} onContentLink={onContentLink} />
    </div>
  );
}
