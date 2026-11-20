import { ToggleGroup, ToggleGroupItem } from "@/shared/components/ui/toggle-group";

import { BAND_LABEL, BAND_ORDER } from "../lib/bands";
import type { LearnerFilter } from "../lib/classLearnersQuery";
import type { Standing } from "../types";

const DOT: Record<Standing, string> = {
  remediate: "bg-destructive",
  reinforce: "bg-muted-foreground/50",
  extend: "bg-primary",
  untested: "bg-border",
};

/** The list kept to everyone, one standing, or those with notes to review, each with its count. */
export function LearnerFilters({
  value,
  onChange,
  classSize,
  counts,
  notesToReview,
}: {
  value: LearnerFilter;
  onChange: (next: LearnerFilter) => void;
  classSize: number;
  counts: Record<Standing, number> | undefined;
  notesToReview: number;
}) {
  const standings: Standing[] = [...BAND_ORDER, "untested"];
  return (
    <ToggleGroup
      aria-label="Show"
      variant="outline"
      size="sm"
      spacing={1}
      value={[value]}
      onValueChange={(next) => onChange((next[0] as LearnerFilter | undefined) ?? "all")}
      className="flex-wrap"
    >
      <ToggleGroupItem value="all">
        All <span className="text-muted-foreground">{classSize}</span>
      </ToggleGroupItem>
      {standings
        .filter((standing) => (counts?.[standing] ?? 0) > 0)
        .map((standing) => (
          <ToggleGroupItem key={standing} value={standing}>
            <span aria-hidden="true" className={`size-2 rounded-full ${DOT[standing]}`} />
            {standing === "untested" ? "Not tested yet" : BAND_LABEL[standing]}
            <span className="text-muted-foreground">{counts?.[standing]}</span>
          </ToggleGroupItem>
        ))}
      {notesToReview > 0 ? (
        <ToggleGroupItem value="to-review">
          Notes to review <span className="text-muted-foreground">{notesToReview}</span>
        </ToggleGroupItem>
      ) : null}
    </ToggleGroup>
  );
}
