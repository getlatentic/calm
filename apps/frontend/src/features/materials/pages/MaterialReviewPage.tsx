import { useState } from "react";

import { Badge } from "@/shared/components/ui/Badge";
import { Button } from "@/shared/components/ui/Button";

import { MaterialContent } from "../components/MaterialContent";
import {
  useApproveMaterial,
  useMaterial,
  useMaterialApprovals,
  useMaterialRevisions,
  useReviseMaterial,
} from "../hooks/useMaterials";
import { materialStatus } from "../status";
import { Material } from "../types";

const TITLES: Record<Material["type"], string> = {
  "revision-pack": "Revision pack",
  "class-test": "Class test",
  "lesson-note-draft": "Lesson-note draft",
};

function Decision({ material }: { material: Material }) {
  const approve = useApproveMaterial(material.id);
  const revise = useReviseMaterial(material.id);
  const [feedback, setFeedback] = useState("");
  const approved = material.review_status === "approved";
  const isClassTest = material.type === "class-test";

  return (
    <section className="space-y-3 rounded-2xl border border-(--line) bg-(--surface) p-5">
      <div className="flex items-center justify-between">
        <h2 className="text-base font-semibold text-(--ink)">Your decision</h2>
        <Badge variant={materialStatus(material).variant}>{materialStatus(material).label}</Badge>
      </div>
      {approve.isError ? (
        <p className="text-xs text-(--danger-ink)">
          It changed since you opened it. Review the current version, then approve again.
        </p>
      ) : null}
      <Button
        isLoading={approve.isPending}
        disabled={approved}
        onClick={() => approve.mutate(material.version)}
      >
        {isClassTest ? "Approve and send to students" : "Approve"}
      </Button>
      {isClassTest && approved ? (
        <p className="text-xs text-(--muted)">Sent to students; it can no longer be revised.</p>
      ) : (
        <div className="space-y-2">
          <label htmlFor="material-feedback" className="text-sm font-semibold text-(--ink)">
            Revise with feedback
          </label>
          <textarea
            id="material-feedback"
            rows={3}
            value={feedback}
            onChange={(event) => setFeedback(event.target.value)}
            placeholder="Say what to change; everything else is kept as it is."
            className="w-full rounded-lg border border-(--line) p-2 text-sm outline-none focus:border-accent-deep"
          />
          {revise.isError ? (
            <p className="text-xs text-(--danger-ink)">The revision failed — please try again.</p>
          ) : null}
          <Button
            size="sm"
            variant="secondary"
            isLoading={revise.isPending}
            disabled={!feedback.trim()}
            onClick={() => revise.mutate(feedback.trim(), { onSuccess: () => setFeedback("") })}
          >
            Send revision
          </Button>
        </div>
      )}
    </section>
  );
}

function History({ materialId }: { materialId: string }) {
  const revisions = useMaterialRevisions(materialId);
  const approvals = useMaterialApprovals(materialId);
  return (
    <section className="space-y-3 rounded-2xl border border-(--line) bg-(--surface) p-5 text-sm">
      <h2 className="text-base font-semibold text-(--ink)">History</h2>
      <ul className="space-y-2">
        {(revisions.data ?? []).map((revision) => (
          <li key={`r${revision.turn_number}`}>
            <span className="font-semibold">Revision {revision.turn_number}:</span>{" "}
            {revision.feedback}
            {revision.summary ? (
              <span className="block text-xs text-(--muted)">{revision.summary}</span>
            ) : null}
          </li>
        ))}
        {(approvals.data ?? []).map((approval) => (
          <li key={approval.id}>
            <span className="font-semibold">Approved</span> version {approval.approved_version}
            {approval.approved_by ? ` by ${approval.approved_by}` : ""}
          </li>
        ))}
      </ul>
      {(revisions.data ?? []).length + (approvals.data ?? []).length === 0 ? (
        <p className="text-xs text-(--muted)">No revisions or approvals yet.</p>
      ) : null}
    </section>
  );
}

/** Any material, read and decided on in one place: approve it, or revise it with feedback. */
export function MaterialReviewPage({ materialId }: { materialId: string }) {
  const query = useMaterial(materialId);
  const material = query.data;

  if (query.isLoading) {
    return <main className="mx-auto max-w-3xl p-8 text-sm text-(--muted)">Loading…</main>;
  }
  if (query.isError || !material) {
    return (
      <main className="mx-auto max-w-3xl p-8 text-center">
        <h1 className="text-xl font-semibold text-(--ink)">Material not found</h1>
      </main>
    );
  }
  const spec = material.provenance.specification;
  return (
    <main className="mx-auto grid w-full max-w-[78rem] gap-6 p-6 md:grid-cols-[minmax(0,1fr)_22rem] md:p-8">
      <div className="space-y-4">
        <header className="space-y-1">
          <p className="text-sm uppercase tracking-wide text-(--accent-deep)">
            {TITLES[material.type]}
            {material.level === "learner" ? " · for one learner" : ""}
          </p>
          <p className="text-xs text-(--muted)">
            Version {material.version}
            {spec ? ` · spec revision ${spec.revision}` : ""}
            {material.provenance.pipeline ? ` · pipeline ${material.provenance.pipeline}` : ""}
          </p>
        </header>
        <MaterialContent material={material} />
      </div>
      <aside className="space-y-4">
        <Decision material={material} />
        <History materialId={material.id} />
      </aside>
    </main>
  );
}
