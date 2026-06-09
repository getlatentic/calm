"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useQuery } from "@tanstack/react-query";

import { RevisionChatPanel } from "@/features/lesson-plan/components/RevisionChatPanel";
import { SessionPlanView } from "@/features/lesson-plan/components/SessionPlanView";
import {
  PlanGenerationResponse,
  usePlanGenerator,
} from "@/features/lesson-plan/hooks/usePlanGenerator";
import { apiFetch } from "@/shared/api/client";
import { Button } from "@/shared/components/ui/Button";
import { Card } from "@/shared/components/ui/Card";

import { useExperiment, useFreezeExperimentPlan } from "../hooks/useExperiments";
import { experimentTitle } from "../lib/experiments";

/**
 * Teacher's review-and-accept step for one lesson plan draft. Closes the
 * original "Author → ??? → Freeze" gap where the freeze action was offered
 * without any way to see what was being approved, and lets the teacher refine
 * the draft with AI feedback before accepting.
 *
 * Reuses the production lesson-plan components verbatim — SessionPlanView
 * (rendering) + RevisionChatPanel (select-and-instruct AI revision) — so the
 * teacher's authoring loop here is the same one they use in production. Accept
 * is the experiment ``freeze``, which now re-binds to whatever revised head
 * version the teacher arrived at.
 *
 * Surfaces no research-condition terminology (C0–C3, C4, hypothesis, study
 * pack) — to the teacher this is just "your lesson plan".
 */
export function TeacherExperimentPlanReviewPage({
  experimentId,
}: {
  experimentId: string;
}) {
  const experimentQuery = useExperiment(experimentId);
  const experiment = experimentQuery.data;
  const planVersionId = experiment?.plan_version_id ?? null;
  const isAccepted = Boolean(experiment?.baseline_approved_by);

  // Resolve the plan_id from the bound version so the workspace below can key
  // its cache on plan_id — the key RevisionChatPanel writes revised versions to.
  const resolveQuery = useQuery({
    queryKey: ["plan", planVersionId],
    queryFn: () =>
      apiFetch<PlanGenerationResponse>(`/artefacts/lesson-plans/${planVersionId}`),
    enabled: Boolean(planVersionId),
  });
  const planId = resolveQuery.data?.plan_id ?? null;

  if (experimentQuery.isLoading) {
    return <Shell>{<Loading label="Loading lesson…" />}</Shell>;
  }
  if (!experiment) {
    return (
      <Shell>
        <Card padding="lg">
          <p className="text-sm text-(--muted)">Lesson not found.</p>
        </Card>
      </Shell>
    );
  }
  if (!planVersionId) {
    return (
      <Shell>
        <Card padding="lg" className="space-y-2">
          <h1 className="text-xl font-semibold text-(--ink)">No draft to review</h1>
          <p className="text-sm text-(--muted)">
            This lesson doesn&apos;t have a draft plan yet — author it from your
            lessons list and you&apos;ll land here.
          </p>
        </Card>
      </Shell>
    );
  }

  return (
    <Shell>
      <header className="space-y-1">
        <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-(--accent)">
          Teacher · review &amp; refine
        </p>
        <h1 className="text-2xl font-semibold text-(--ink)">
          {experimentTitle(experiment)}
        </h1>
        <p className="text-xs text-(--muted)">
          {[experiment.subject_name, experiment.grade_level].filter(Boolean).join(" · ")}
        </p>
        <p className="text-sm text-(--muted)">
          Read the draft below. Edit it with feedback to the assistant if you&apos;d
          like, then accept it when you&apos;re satisfied — study packs begin
          preparing for your students.
        </p>
      </header>

      {resolveQuery.isLoading || !planId ? (
        <Loading label="Loading draft plan…" />
      ) : (
        <PlanReviewWorkspace
          experimentId={experimentId}
          planId={planId}
          isAccepted={isAccepted}
        />
      )}
    </Shell>
  );
}

/**
 * The plan body + revision loop, keyed entirely on ``planId`` so RevisionChatPanel's
 * in-place cache update (``["plan", planId]``) re-renders the plan after each turn.
 */
function PlanReviewWorkspace({
  experimentId,
  planId,
  isAccepted,
}: {
  experimentId: string;
  planId: string;
  isAccepted: boolean;
}) {
  const router = useRouter();
  const { planData, isFetching } = usePlanGenerator(planId);
  const freeze = useFreezeExperimentPlan(experimentId);

  const handleAccept = async () => {
    // Pass the current head version so the feedback-loop revisions are the ones
    // that get frozen (not the version bound when the draft was first authored).
    await freeze.mutateAsync(planData?.version_id ?? null);
    router.push("/research/teacher/experiment-plans");
  };

  if (isFetching || !planData) {
    return <Loading label="Loading draft plan…" />;
  }

  return (
    <div className="space-y-5">
      <Card padding="lg" className="space-y-6">
        <SessionPlanView sessionPlan={planData.session_plan} />
        {!isAccepted ? <RevisionChatPanel planId={planId} /> : null}
      </Card>

      <div className="sticky bottom-4 z-10 flex flex-wrap items-center justify-between gap-3 border border-(--accent)/40 bg-(--accent-soft) px-4 py-3">
        {isAccepted ? (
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
          {!isAccepted ? (
            <Button isLoading={freeze.isPending} onClick={() => void handleAccept()}>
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
    </div>
  );
}

function Shell({ children }: { children: React.ReactNode }) {
  return (
    <main className="mx-auto flex w-full max-w-3xl flex-col gap-5 px-6 py-8">
      <Link
        href="/research/teacher/experiment-plans"
        className="self-start text-sm text-(--accent-deep) hover:underline"
      >
        ← Back to your lessons
      </Link>
      {children}
    </main>
  );
}

function Loading({ label }: { label: string }) {
  return (
    <Card padding="lg">
      <p className="text-sm text-(--muted)">{label}</p>
    </Card>
  );
}
