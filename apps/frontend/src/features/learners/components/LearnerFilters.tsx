import { ToggleGroup, ToggleGroupItem } from "@/shared/components/ui/toggle-group";

import type { LearnerFilter } from "../lib/classLearnersQuery";
import type { Standing } from "../types";

import { filterChips } from "../lib/learnerFilterChips";

const GROUP = { "aria-label": "Show", variant: "outline", size: "sm", spacing: 1 } as const;

/** The list kept to everyone, one standing, or those with notes to review, each with its count. */
export function LearnerFilters({
  value,
  onChange,
  classSize,
  counts,
  notesToReview,
}: {
  classSize: number;
  counts: Record<Standing, number> | undefined;
  notesToReview: number;
  onChange: (next: LearnerFilter) => void;
  value: LearnerFilter;
}) {
  const chips = filterChips(counts);
  const hasNotesToReview = notesToReview > 0;
  const pick = (next: string[]) => onChange((next[0] as LearnerFilter | undefined) ?? "all");
  return (
    <ToggleGroup
      {...GROUP}
      className="max-w-full flex-nowrap overflow-x-auto sm:flex-wrap [&>*]:shrink-0"
      value={[value]}
      onValueChange={pick}
    >
      <ToggleGroupItem value="all">
        All <span className="text-muted-foreground">{classSize}</span>
      </ToggleGroupItem>
      {chips.map((chip) => (
        <ToggleGroupItem key={chip.standing} value={chip.standing}>
          <span aria-hidden="true" className={`size-2 rounded-full ${chip.dotClass}`} />
          {chip.label}
          <span className="text-muted-foreground">{chip.count}</span>
        </ToggleGroupItem>
      ))}
      {hasNotesToReview && (
        <ToggleGroupItem value="to-review">
          Notes to review <span className="text-muted-foreground">{notesToReview}</span>
        </ToggleGroupItem>
      )}
    </ToggleGroup>
  );
}
