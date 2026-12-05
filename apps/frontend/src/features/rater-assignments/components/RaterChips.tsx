import type { AssignedRater } from "../types";

import { Hint } from "./AssignmentParts";

const PILL_CLASS =
  "inline-flex items-center gap-1 border border-input bg-background px-2 py-0.5 text-xs text-muted-foreground";

export function RaterChips({ raters }: { raters: AssignedRater[] }) {
  if (raters.length === 0) {
    return <Hint>No raters yet.</Hint>;
  }
  return (
    <ul className="flex flex-wrap gap-1.5">
      {raters.map((rater) => (
        <li key={rater.assignment_id} className={PILL_CLASS}>
          <span className="font-medium text-foreground">{rater.display_name}</span>
          {rater.is_adjudicator && (
            <span className="text-[10px] uppercase tracking-wide text-primary">
              · adjudicator
            </span>
          )}
        </li>
      ))}
    </ul>
  );
}
