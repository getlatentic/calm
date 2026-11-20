import { buttonVariants } from "@/shared/components/ui/button";
import { StatusMark } from "@/shared/components/ui/StatusMark";
import { Link } from "@/shared/router";

import { PackArtefact } from "../types";
import { ContentSkeleton } from "@/shared/components/loading/LoadingSkeletons";

type PendingPackListProps = {
  packs: PackArtefact[];
  isLoading: boolean;
  /** `approved` lists notes the teacher has already approved. */
  kind?: "waiting" | "approved";
};

const packTitle = (pack: PackArtefact) =>
  pack.manifest?.subtopic || pack.manifest?.topic || "Personalised study pack";

/** Names the lesson a note belongs to, since each learner has one note per lesson. */
const packMeta = (pack: PackArtefact) =>
  [pack.manifest?.week ? `Week ${pack.manifest.week}` : null, packTitle(pack), pack.manifest?.subject, pack.manifest?.grade]
    .filter(Boolean)
    .join(" · ");

/** The notes waiting for the teacher: one line per learner, each with the button that opens it. */
export function PendingPackList({ packs, isLoading, kind = "waiting" }: PendingPackListProps) {
  if (isLoading) {
    return <ContentSkeleton label="Loading the notes" />;
  }
  if (packs.length === 0) {
    return kind === "approved" ? (
      <p className="text-sm text-muted-foreground">No note has been approved yet.</p>
    ) : (
      <p className="text-sm text-muted-foreground">
        No notes are waiting. A learner&apos;s note arrives here once they answer the class test.
      </p>
    );
  }

  return (
    <ul className="border border-border bg-card">
      {packs.map((pack) => (
        <li
          key={pack.artefact_id}
          className="flex items-center gap-4 border-t border-border px-4 py-3 first:border-t-0"
        >
          <StatusMark kind={kind === "approved" ? "complete" : "needsYou"} label={kind === "approved" ? "Approved" : "Waiting for your review"} />
          <span className="flex min-w-0 flex-1 flex-col">
            <span className="text-sm font-semibold text-foreground">{pack.learner_name ?? pack.learner_id ?? "A learner"}</span>
            <span className="text-xs text-muted-foreground">{packMeta(pack)}</span>
          </span>
          <Link
            href={`/app/pack-reviews/${pack.artefact_id}`}
            className={buttonVariants({ variant: "secondary", size: "sm" })}
          >
            {kind === "approved" ? "Open" : "Review"}
          </Link>
        </li>
      ))}
    </ul>
  );
}
