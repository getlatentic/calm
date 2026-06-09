"use client";

import Link from "next/link";

import { Button } from "@/shared/components/ui/Button";
import { Card } from "@/shared/components/ui/Card";

import { useCreateReviewNote } from "../hooks/useExperiments";
import type { ExperimentSummary } from "../lib/experiments";

/**
 * The teacher gate that follows plan acceptance: the teacher explicitly creates
 * the class review note (which runs the background build), then reviews and
 * accepts it. Accepting unlocks the personalised student review notes (this is
 * the "C4" teacher-validation gate, but no internal codes surface to the teacher).
 *
 * States: nothing until the plan is accepted; a "Create" action while no note
 * exists; a "preparing" note while the build runs; the review link once it's
 * ready; nothing once accepted (so the lesson advances).
 */
export function ExperimentBasePackGate({ experiment }: { experiment: ExperimentSummary }) {
  const readiness = experiment.readiness;
  const planFrozen = Boolean(experiment.plan_version_id && experiment.baseline_approved_by);
  const buildStarted = experiment.h1_summary.execution_count > 0;
  const create = useCreateReviewNote(experiment.experiment_id);

  // Only relevant after the plan is accepted; nothing to do once it's accepted.
  if (!planFrozen || readiness.base_pack_approved) return null;

  // Not generated yet, and no build running → the teacher's explicit create step.
  if (!readiness.base_pack_ready && !buildStarted) {
    return (
      <Card padding="lg" className="space-y-3 border border-(--warning-ink)/30 bg-(--warning-tint)/30">
        <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-(--warning-ink)">
          Class review note · ready to create
        </p>
        <p className="text-sm text-(--ink)">
          Create the class review note from your accepted lesson. You&apos;ll review and
          accept it next, before your students&apos; personalised notes are built from it.
        </p>
        {create.isError ? (
          <p className="text-sm text-(--danger-ink)">Couldn&apos;t start it — please try again.</p>
        ) : null}
        <Button isLoading={create.isPending} onClick={() => create.mutate()}>
          Create the class review note
        </Button>
      </Card>
    );
  }

  // Build running but the note isn't ready yet.
  if (!readiness.base_pack_ready || !readiness.base_pack_artefact_id) {
    return (
      <Card padding="lg" className="space-y-2 border border-(--line) bg-(--surface)">
        <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-(--muted)">
          Class review note · preparing
        </p>
        <p className="text-sm text-(--muted)">
          The review note for your class is being prepared from your accepted lesson.
          It will appear here for your review shortly — refresh in a moment.
        </p>
      </Card>
    );
  }

  const reviewHref = `/research/teacher/pack-reviews/${readiness.base_pack_artefact_id}`;

  return (
    <Card padding="lg" className="space-y-3 border border-(--warning-ink)/30 bg-(--warning-tint)/30">
      <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-(--warning-ink)">
        Class review note · awaiting you
      </p>
      <p className="text-sm text-(--ink)">
        The review note generated from your lesson is ready. Read it through, refine it
        if you&apos;d like, and accept it when you&apos;re satisfied — your students&apos;
        personalised review notes are built from the note you accept.
      </p>
      <Link
        href={reviewHref}
        className="inline-flex h-9 items-center bg-(--accent) px-4 text-sm font-semibold text-white transition hover:bg-(--accent-bright)"
      >
        Review the review note →
      </Link>
    </Card>
  );
}
