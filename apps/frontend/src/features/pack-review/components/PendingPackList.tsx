import { Notice } from "@/features/evaluation/components/Notice";
import { ContentSkeleton } from "@/shared/components/loading/LoadingSkeletons";
import { buttonVariants } from "@/shared/components/ui/button";
import { StatusMark } from "@/shared/components/ui/StatusMark";
import { assertNever } from "@/shared/lib/assertNever";
import { firstText } from "@/shared/lib/firstText";
import { Link } from "@/shared/router";

import { PackArtefact } from "../types";
import { PackListKind, resolvePendingPackView } from "./pendingPackView";

type PendingPackListProps = {
  isLoading: boolean;
  /** `approved` lists notes the teacher has already approved. */
  kind?: PackListKind;
  packs: PackArtefact[];
};

const packTitle = (pack: PackArtefact) =>
  firstText(pack.manifest.subtopic, pack.manifest.topic) ?? "Personalised study pack";

/** Names the lesson a note belongs to, since each learner has one note per lesson. */
const packMeta = (pack: PackArtefact) =>
  [pack.manifest.week ? `Week ${pack.manifest.week}` : null, packTitle(pack), pack.manifest.subject, pack.manifest.grade]
    .filter(Boolean)
    .join(" · ");

const ROW_BY_KIND = {
  approved: { mark: "complete", markLabel: "Approved", action: "Open" },
  waiting: { mark: "needsYou", markLabel: "Waiting for your review", action: "Review" },
} as const;

function PackRow({ pack, kind }: { kind: PackListKind; pack: PackArtefact; }) {
  const row = ROW_BY_KIND[kind];
  const learnerName = pack.learner_name ?? pack.learner_id ?? "A learner";
  const meta = packMeta(pack);
  return (
    <li className="flex items-center gap-4 border-t border-border px-4 py-3 first:border-t-0">
      <StatusMark kind={row.mark} label={row.markLabel} />
      <span className="flex min-w-0 flex-1 flex-col">
        <span className="text-sm font-semibold text-foreground">
          {learnerName}
        </span>
        <span className="text-xs text-muted-foreground">{meta}</span>
      </span>
      <Link
        className={buttonVariants({ variant: "secondary", size: "sm" })}
        href={`/app/pack-reviews/${pack.artefact_id}`}
      >
        {row.action}
      </Link>
    </li>
  );
}

/** The notes waiting for the teacher: one line per learner, each with the button that opens it. */
export function PendingPackList({ packs, isLoading, kind = "waiting" }: PendingPackListProps) {
  const view = resolvePendingPackView(packs, isLoading, kind);
  switch (view.kind) {
    case "loading":
      return <ContentSkeleton label="Loading the notes" />;
    case "nothingApproved":
      return <Notice>No note has been approved yet.</Notice>;
    case "nothingWaiting":
      return (
        <Notice>
          No notes are waiting. A learner&apos;s note arrives here once they answer the class test.
        </Notice>
      );
    case "packs":
      return (
        <ul className="border border-border bg-card">
          {view.packs.map((pack) => (
            <PackRow key={pack.artefact_id} kind={kind} pack={pack} />
          ))}
        </ul>
      );
    default:
      return assertNever(view);
  }
}
