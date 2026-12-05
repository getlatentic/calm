import type { NeedsItem } from "@/shared/components/workspace/RightPanel";

import { buttonVariants } from "@/shared/components/ui/button";
import { Link } from "@/shared/router";

import { notesNeedDetail } from "../lib/notesNeed";

/** What waits for the teacher on the learner pages: the personalised notes to review, when there are any. */
export function learnerNeeds(notesToReview: number, whose: string): NeedsItem[] {
  if (notesToReview <= 0) {
    return [];
  }
  return [
    {
      id: "notes",
      title: "Personalised notes",
      detail: notesNeedDetail(notesToReview, whose),
      actions: (
        <Link className={buttonVariants({ variant: "secondary", size: "sm" })} href="/app/pack-reviews">
          Review
        </Link>
      ),
    },
  ];
}
