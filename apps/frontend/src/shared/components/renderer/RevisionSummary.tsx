import { withoutInternalIds } from "@/shared/utils/revisionSummary";

import { RichText } from "./RichText";

/** What a revision changed, as markdown with its maths drawn, and no internal ids. */
export function RevisionSummary({
  text,
  className = "",
}: {
  text: string;
  className?: string;
}) {
  return (
    <div className={`prose max-w-none [&_p]:inline ${className}`}>
      <RichText text={withoutInternalIds(text)} breaks={false} />
    </div>
  );
}
