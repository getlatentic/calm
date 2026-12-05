import { buttonVariants } from "@/shared/components/ui/button";
import { type NeedsItem, RightPanel } from "@/shared/components/workspace/RightPanel";
import { Link } from "@/shared/router";

const reviewNotes = (count: number): NeedsItem[] =>
  count === 0
    ? []
    : [
        {
          id: "notes",
          title: "Personalised notes",
          detail: `${count} to review`,
          actions: (
            <Link className={buttonVariants({ variant: "secondary", size: "sm" })} href="/app/pack-reviews">
              Review
            </Link>
          ),
        },
      ];

/** The side panel: the personalised notes waiting for review, and where the agent chats are. */
export function LandingPanel({ notesToReview }: { notesToReview: number }) {
  return (
    <RightPanel
      agent={
        <p className="text-xs text-muted-foreground/70">
          Each material has its own chat with the agent. Open a lesson to find them.
        </p>
      }
      needs={reviewNotes(notesToReview)}
    />
  );
}
