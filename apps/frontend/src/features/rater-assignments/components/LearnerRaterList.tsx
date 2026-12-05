import type { H2AssignmentSlot } from "../types";

import { learnerName } from "../lib/slotView";
import { RaterChips } from "./RaterChips";

export function LearnerRaterList({ slots }: { slots: H2AssignmentSlot[] }) {
  return (
    <ul className="space-y-2">
      {slots.map((slot) => (
        <li key={slot.focal_case_id} className="flex flex-wrap items-center gap-3 text-sm">
          <span className="font-medium text-foreground">
            {learnerName(slot)}
          </span>
          <RaterChips raters={slot.raters} />
        </li>
      ))}
    </ul>
  );
}
