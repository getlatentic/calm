import { buttonVariants } from "@/shared/components/ui/button";
import type { NeedsItem } from "@/shared/components/workspace/RightPanel";
import { Link } from "@/shared/router";

import { notesNeedDetail } from "../lib/notesNeed";

/** What waits for the teacher on the learner pages: the personalised notes to review, when there are any. */
export function learnerNeeds(notesToReview: number, whose: string): NeedsItem[] {
  if (notesToReview <= 0) return [];
  return [
    {
      id: "notes",
      title: "Personalised notes",
      detail: notesNeedDetail(notesToReview, whose),
      actions: (
        <Link href="/app/pack-reviews" className={buttonVariants({ variant: "secondary", size: "sm" })}>
          Review
        </Link>
      ),
    },
  ];
}
