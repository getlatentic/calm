"use client";

import Link from "next/link";

import { Badge } from "@/shared/components/ui/Badge";
import { Button } from "@/shared/components/ui/Button";

import { MissingPackPanel } from "../components/MissingPackPanel";
import { PackManifestPreview } from "../components/PackManifestPreview";
import { PackRevisionChatPanel } from "../components/PackRevisionChatPanel";
import { usePackReview } from "../hooks/usePackReview";

/**
 * Teacher review screen for one per-student pack: render the pack, send revision
 * feedback (HITL chat), then approve. Only approved packs are shown to students.
 */
export default function PackReviewDetailPage({ artefactId }: { artefactId: string }) {
  const {
    pack,
    isLoading,
    isError,
    approve,
    isApproving,
    isApproved,
    approveError,
    applyRevisedManifest,
  } = usePackReview(artefactId);

  if (isLoading) {
    return <p className="p-8 text-sm text-(--muted)">Loading pack…</p>;
  }
  if (isError || !pack) {
    return (
      <main className="mx-auto max-w-[40rem] p-8 text-center">
        <h1 className="text-xl font-semibold text-(--ink)">Pack not found</h1>
        <Link href="/research/teacher/pack-reviews" className="mt-4 inline-block">
          <Button variant="ghost">Back to review queue</Button>
        </Link>
      </main>
    );
  }

  const isBasePack = !pack.learner_id;

  return (
    <main className="mx-auto w-full max-w-[68rem] p-6 md:p-8">
      <header className="mb-6 flex flex-wrap items-start justify-between gap-4">
        <div className="space-y-1">
          <p className="text-sm uppercase tracking-wide text-(--accent-deep)">
            {isBasePack ? "Review class base pack" : "Review pack"}
          </p>
          <h1 className="text-2xl font-semibold text-(--ink)">
            {pack.manifest.subtopic || pack.manifest.topic || "Study pack"}
          </h1>
          <p className="text-sm text-(--muted)">
            {isBasePack
              ? "Class base — personalised student packs start from this once approved."
              : `Student: ${pack.learner_id}`}
          </p>
          <Badge variant={isApproved ? "success" : "warning"}>
            {isApproved ? "Approved" : "Pending approval"}
          </Badge>
        </div>
        <div className="flex items-center gap-3">
          <Link href="/research/teacher/pack-reviews">
            <Button variant="ghost">Back to queue</Button>
          </Link>
          <Button onClick={() => approve()} isLoading={isApproving} disabled={isApproved}>
            {isApproved ? "Approved ✓" : isBasePack ? "Approve base pack" : "Approve for student"}
          </Button>
        </div>
      </header>

      {approveError ? (
        <p className="mb-4 text-sm text-(--danger)">Approval failed — please try again.</p>
      ) : null}

      {isBasePack ? (
        <div className="mb-6">
          <MissingPackPanel planVersionId={pack.plan_version_id} />
        </div>
      ) : null}

      <div className="grid gap-6 lg:grid-cols-[1fr_22rem]">
        <PackManifestPreview manifest={pack.manifest} />
        <div className="lg:sticky lg:top-6 lg:self-start">
          <PackRevisionChatPanel artefactId={artefactId} onRevised={applyRevisedManifest} />
        </div>
      </div>
    </main>
  );
}
