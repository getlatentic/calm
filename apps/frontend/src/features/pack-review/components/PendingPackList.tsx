import { Link } from "@/shared/router";

import { Badge } from "@/shared/components/ui/Badge";
import { Button } from "@/shared/components/ui/Button";

import { PackArtefact } from "../types";

type PendingPackListProps = {
  packs: PackArtefact[];
  isLoading: boolean;
};

const packTitle = (pack: PackArtefact) =>
  pack.manifest?.subtopic || pack.manifest?.topic || "Personalised study pack";

const packMeta = (pack: PackArtefact) =>
  [pack.manifest?.subject, pack.manifest?.grade, pack.manifest?.topic]
    .filter(Boolean)
    .join(" · ") || "Lesson pack";

/** Teacher review queue: one row per pending per-student pack. */
export function PendingPackList({ packs, isLoading }: PendingPackListProps) {
  if (isLoading) {
    return <p className="text-sm text-(--muted)">Loading pending packs…</p>;
  }
  if (packs.length === 0) {
    return (
      <div className="rounded-2xl border border-dashed border-(--line) bg-(--surface) p-8 text-center">
        <h3 className="font-semibold text-(--ink)">No packs awaiting review</h3>
        <p className="mt-1 text-sm text-(--muted)">
          When a student submits their exit assessment, their personalised pack
          lands here.
        </p>
      </div>
    );
  }

  return (
    <ul className="space-y-3">
      {packs.map((pack) => (
        <li
          key={pack.artefact_id}
          className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-(--line) bg-(--surface) p-4"
        >
          <div className="space-y-1">
            <div className="flex items-center gap-2">
              <h4 className="font-semibold text-(--ink)">{packTitle(pack)}</h4>
              <Badge variant="warning">Pending</Badge>
            </div>
            <p className="text-xs text-(--muted)">{packMeta(pack)}</p>
            <p className="text-xs text-(--muted)">
              Student: {pack.learner_name ?? pack.learner_id ?? "—"}
            </p>
          </div>
          <Link href={`/research/teacher/pack-reviews/${pack.artefact_id}`}>
            <Button size="sm">Review &amp; approve</Button>
          </Link>
        </li>
      ))}
    </ul>
  );
}
