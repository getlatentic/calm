"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useQuery } from "@tanstack/react-query";

import { SessionPlanView } from "@/features/lesson-plan/components/SessionPlanView";
import type { PlanGenerationResponse } from "@/features/lesson-plan/hooks/usePlanGenerator";
import { apiFetch } from "@/shared/api/client";
import { Button } from "@/shared/components/ui/Button";
import { Card } from "@/shared/components/ui/Card";

import { useExperiment, useFreezeExperimentPlan } from "../hooks/useExperiments";
import { experimentTitle } from "../lib/experiments";

/**
 * Teacher's review-and-accept step for one lesson plan draft. Closes the
 * original "Author → ??? → Freeze" gap where the freeze action was offered
 * without any way to see what was being approved.
 *
 * Surfaces no research-condition terminology (C0–C3, C4, hypothesis, study
 * pack) — to the teacher this is just "your lesson plan". The accept action
 * is the same backend ``freeze`` call.
 */
export function TeacherExperimentPlanReviewPage({
  experimentId,
}: {
  experimentId: string;
}) {
  const router = useRouter();
  const experimentQuery = useExperiment(experimentId);
  const experiment = experimentQuery.data;
  const planVersionId = experiment?.plan_version_id ?? null;
  const isFrozen = Boolean(experiment?.baseline_approved_by);

  const planQuery = useQuery({
    queryKey: ["plan", planVersionId],
    queryFn: () =>
      apiFetch<PlanGenerationResponse>(`/artefacts/lesson-plans/${planVersionId}`),
    enabled: Boolean(planVersionId),
  });
  const freeze = useFreezeExperimentPlan(experimentId);

  if (experimentQuery.isLoading) {
    return (
      <main className="mx-auto w-full max-w-3xl px-6 py-8">
        <Card padding="lg">
          <p className="text-sm text-(--muted)">Loading experiment…</p>
        </Card>
      </main>
    );
  }
  if (!experiment) {
    return (
      <main className="mx-auto w-full max-w-3xl px-6 py-8">
        <Card padding="lg">
          <p className="text-sm text-(--muted)">Experiment not found.</p>
        </Card>
      </main>
    );
  }
  if (!planVersionId) {
    return (
      <main className="mx-auto flex w-full max-w-3xl flex-col gap-3 px-6 py-8">
        <BackLink />
        <Card padding="lg" className="space-y-2">
          <h1 className="text-xl font-semibold text-(--ink)">No draft to review</h1>
          <p className="text-sm text-(--muted)">
            This experiment doesn&apos;t have a draft plan yet — author it from the queue
            and you&apos;ll land here.
          </p>
        </Card>
      </main>
    );
  }

  const handleFreeze = async () => {
    await freeze.mutateAsync();
    router.push("/research/teacher/experiment-plans");
  };

  return (
    <main className="mx-auto flex w-full max-w-3xl flex-col gap-5 px-6 py-8">
      <BackLink />
      <header className="space-y-1">
        <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-(--accent)">
          Teacher · review draft
        </p>
        <h1 className="text-2xl font-semibold text-(--ink)">
          {experimentTitle(experiment)}
        </h1>
        <p className="text-xs text-(--muted)">
          {[experiment.subject_name, experiment.grade_level].filter(Boolean).join(" · ")}
        </p>
        <p className="text-sm text-(--muted)">
          Read the draft below. Accept it when you&apos;re satisfied — it locks in as
          the lesson plan and study packs begin preparing for your students.
        </p>
      </header>

      {planQuery.isLoading ? (
        <Card padding="lg">
          <p className="text-sm text-(--muted)">Loading draft plan…</p>
        </Card>
      ) : planQuery.isError || !planQuery.data ? (
        <Card padding="lg" className="space-y-2">
          <h2 className="text-base font-semibold text-(--ink)">
            Couldn&apos;t load the draft plan
          </h2>
          <p className="font-mono text-xs text-(--muted)">{planVersionId}</p>
        </Card>
      ) : (
        <Card padding="lg" className="space-y-4">
          <SessionPlanView sessionPlan={planQuery.data.session_plan} />
        </Card>
      )}

      <div className="sticky bottom-4 z-10 flex flex-wrap items-center justify-between gap-3 border border-(--accent)/40 bg-(--accent-soft) px-4 py-3">
        {isFrozen ? (
          <p className="text-sm font-medium text-(--ink)">
            Accepted — study packs are now preparing for your students.
          </p>
        ) : (
          <p className="text-sm text-(--ink)">
            Once accepted, the plan locks in and study packs start preparing for your
            students.
          </p>
        )}
        <div className="flex items-center gap-3">
          {!isFrozen ? (
            <Button isLoading={freeze.isPending} onClick={() => void handleFreeze()}>
              Accept the plan
            </Button>
          ) : null}
          <Link
            href="/research/teacher/experiment-plans"
            className="text-sm font-semibold text-(--accent-deep) hover:underline"
          >
            Back to your lessons
          </Link>
        </div>
      </div>
      {freeze.isError ? (
        <p className="text-sm text-(--danger-ink)">
          {freeze.error instanceof Error ? freeze.error.message : "Couldn't accept the plan."}
        </p>
      ) : null}
    </main>
  );
}

function BackLink() {
  return (
    <Link
      href="/research/teacher/experiment-plans"
      className="self-start text-sm text-(--accent-deep) hover:underline"
    >
      ← Back to queue
    </Link>
  );
}
