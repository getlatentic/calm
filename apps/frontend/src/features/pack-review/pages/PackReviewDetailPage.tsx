import { useState } from "react";
import { Link } from "@/shared/router";

import { Badge } from "@/shared/components/ui/Badge";
import { Button } from "@/shared/components/ui/Button";

import { LessonPlanComparePanel } from "../components/LessonPlanComparePanel";
import { MissingPackPanel } from "../components/MissingPackPanel";
import { PackManifestPreview } from "../components/PackManifestPreview";
import { PackRevisionChatPanel } from "../components/PackRevisionChatPanel";
import { useReviewLessonPlan } from "../hooks/useReviewLessonPlan";
import { usePackReview } from "../hooks/usePackReview";

/**
 * Teacher review screen for one revision note: render the note, optionally compare
 * it side-by-side with the authored lesson plan, send revision feedback (HITL
 * chat), then accept. Only accepted notes flow on to students.
 */
export default function PackReviewDetailPage({
  artefactId,
}: {
  artefactId: string;
}) {
  const {
    pack,
    isLoading,
    isError,
    approve,
    isApproving,
    isApproved,
    approveError,
    approveConflict,
    applyRevisedManifest,
  } = usePackReview(artefactId);
  const [comparing, setComparing] = useState(false);
  const planQuery = useReviewLessonPlan(
    pack?.plan_version_id ?? "",
    comparing && Boolean(pack),
  );

  if (isLoading) {
    return <p className="p-8 text-sm text-(--muted)">Loading revision note…</p>;
  }
  if (isError || !pack) {
    return (
      <main className="mx-auto max-w-[40rem] p-8 text-center">
        <h1 className="text-xl font-semibold text-(--ink)">
          Revision note not found
        </h1>
        <Link
          href="/research/teacher/pack-reviews"
          className="mt-4 inline-block"
        >
          <Button variant="ghost">Back to review queue</Button>
        </Link>
      </main>
    );
  }

  const isBasePack = !pack.learner_id;

  return (
    <main className="mx-auto w-full max-w-[78rem] p-6 md:p-8">
      <header className="mb-6 flex flex-wrap items-start justify-between gap-4">
        <div className="space-y-1">
          <p className="text-sm uppercase tracking-wide text-(--accent-deep)">
            {isBasePack ? "Class revision note" : "Personalised revision note"}
          </p>
          <h1 className="text-2xl font-semibold text-(--ink)">
            {pack.manifest.subtopic || pack.manifest.topic || "Revision note"}
          </h1>
          <p className="text-sm text-(--muted)">
            {isBasePack
              ? "Class base — personalised revision notes start from this once accepted."
              : `Student: ${pack.learner_name ?? pack.learner_id}`}
          </p>
          <Badge variant={isApproved ? "success" : "warning"}>
            {isApproved ? "Approved" : "Pending approval"}
          </Badge>
        </div>
        <div className="flex items-center gap-3">
          <Button
            variant="ghost"
            onClick={() => setComparing((value) => !value)}
          >
            {comparing ? "Hide lesson plan" : "Compare with lesson plan"}
          </Button>
          <Link href="/research/teacher/pack-reviews">
            <Button variant="ghost">Back to queue</Button>
          </Link>
          <Button
            onClick={() => approve()}
            isLoading={isApproving}
            disabled={isApproved}
          >
            {isApproved
              ? "Approved ✓"
              : isBasePack
                ? "Approve revision note"
                : "Approve for student"}
          </Button>
        </div>
      </header>

      {approveConflict ? (
        <p className="mb-4 text-sm text-(--danger)">
          This pack was revised since you opened it — the latest version is now
          shown. Please re-review and approve again.
        </p>
      ) : approveError ? (
        <p className="mb-4 text-sm text-(--danger)">
          Approval failed — please try again.
        </p>
      ) : null}

      {/* Students' notes are built from the approved class note, never before it. */}
      {isBasePack && isApproved ? (
        <div className="mb-6">
          <MissingPackPanel planVersionId={pack.plan_version_id} />
        </div>
      ) : null}

      {comparing ? (
        <div className="space-y-6">
          <div className="grid gap-6 lg:grid-cols-2">
            <section>
              {planQuery.isLoading ? (
                <p className="text-sm text-(--muted)">Loading lesson plan…</p>
              ) : planQuery.data ? (
                <LessonPlanComparePanel plan={planQuery.data} />
              ) : (
                <p className="text-sm text-(--danger)">
                  Couldn&apos;t load the lesson plan.
                </p>
              )}
            </section>
            <section>
              <p className="mb-3 text-[11px] font-semibold uppercase tracking-[0.18em] text-(--muted)">
                Generated revision note
              </p>
              <PackManifestPreview manifest={pack.manifest} />
            </section>
          </div>
          <PackRevisionChatPanel
            artefactId={artefactId}
            onRevised={applyRevisedManifest}
          />
        </div>
      ) : (
        <div className="grid gap-6 lg:grid-cols-[1fr_22rem]">
          <PackManifestPreview manifest={pack.manifest} />
          <div className="lg:sticky lg:top-6 lg:self-start">
            <PackRevisionChatPanel
              artefactId={artefactId}
              onRevised={applyRevisedManifest}
            />
          </div>
        </div>
      )}
    </main>
  );
}
