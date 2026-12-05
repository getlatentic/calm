import { OverlineSection } from "@/shared/components/ui/Overline";
import { RuledList } from "@/shared/components/ui/RuledList";

import type { HomeRow } from "../lib/lessonHome";

import { HomeRowView } from "./HomeRowView";

/** One titled group of a lesson's rows; a group with no rows is not shown. */
export function HomeSection({
  title,
  rows,
  planVersionId,
}: {
  planVersionId: null | string;
  rows: HomeRow[];
  title: string;
}) {
  if (rows.length === 0) {
    return null;
  }
  return (
    <OverlineSection title={title}>
      <RuledList filled>
        {rows.map((row) => (
          <HomeRowView key={row.key} planVersionId={planVersionId} row={row} />
        ))}
      </RuledList>
    </OverlineSection>
  );
}
