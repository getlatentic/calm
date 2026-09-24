import { Link } from "@/shared/router";
import { useQuery } from "@tanstack/react-query";

import { Button } from "@/shared/components/ui/Button";
import { Card } from "@/shared/components/ui/Card";
import { apiFetch } from "@/shared/api/client";
import { LessonNoteSection } from "@/features/content/components/LessonNoteSection";
import { SessionPlanView } from "@/features/lesson-plan/components/SessionPlanView";
import type { PlanGenerationResponse } from "@/features/lesson-plan/hooks/usePlanGenerator";

import { useDownloadLessonPlanPdf } from "../hooks/useDownloadLessonPlanPdf";
import { useExperiment } from "../hooks/useExperiments";

/**
 * Researcher-facing READ-ONLY preview of the lesson plan attached to an
 * experiment. Resolves the experiment's `plan_version_id`, fetches the plan
 * via the existing lesson-plan endpoint, and renders it with `SessionPlanView`
 * — the same component the teacher edit page uses, just without the edit
 * affordances around it.
 */
export function LessonPlanPreviewPage({ experimentId }: { experimentId: string }) {
  const experimentQuery = useExperiment(experimentId);
  const experiment = experimentQuery.data;
  const planVersionId = experiment?.plan_version_id;

  const planQuery = useQuery({
    queryKey: ["plan", planVersionId],
    queryFn: () => apiFetch<PlanGenerationResponse>(`/artefacts/lesson-plans/${planVersionId}`),
    enabled: Boolean(planVersionId),
  });
  const downloadPdf = useDownloadLessonPlanPdf(planVersionId);

  if (experimentQuery.isLoading || planQuery.isLoading) {
    return (
      <main className="w-full py-4">
        <Card padding="lg">
          <p className="text-sm text-(--muted)">Loading lesson plan…</p>
        </Card>
      </main>
    );
  }

  if (!experiment) {
    return (
      <main className="w-full py-4">
        <Card padding="lg">
          <p className="text-sm text-(--muted)">Experiment not found.</p>
        </Card>
      </main>
    );
  }

  if (!planVersionId) {
    return (
      <main className="w-full py-4">
        <Card padding="lg" className="space-y-2">
          <h1 className="text-xl font-semibold text-(--ink)">No lesson plan attached</h1>
          <p className="text-sm text-(--muted)">
            This experiment doesn&apos;t reference a lesson-plan version yet.
          </p>
        </Card>
      </main>
    );
  }

  if (planQuery.isError || !planQuery.data) {
    return (
      <main className="w-full py-4">
        <Card padding="lg" className="space-y-2">
          <h1 className="text-xl font-semibold text-(--ink)">Couldn&apos;t load the lesson plan</h1>
          <p className="text-sm text-(--muted)">Plan version: {planVersionId}</p>
          <Link
            className="text-sm font-semibold text-(--accent-deep) hover:underline"
            href={`/research/experiments/${experimentId}`}
          >
            Back to Overview
          </Link>
        </Card>
      </main>
    );
  }

  const plan = planQuery.data;
  return (
    <main className="flex w-full flex-col gap-3 py-2">
      <div className="flex flex-wrap items-baseline justify-between gap-3 border-b border-(--line) pb-2">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.18em] text-(--muted)">
            Lesson plan · read only
          </p>
          <p className="text-sm text-(--muted)">
            The teacher-confirmed lesson plan this experiment is anchored to. View only — the
            researcher cannot edit; lesson-plan changes happen in the teacher workspace.
          </p>
        </div>
        <div className="flex shrink-0 items-center gap-3">
          <p className="font-mono text-xs text-(--muted)" title={planVersionId}>
            v{plan.version_id?.slice(0, 8) ?? planVersionId.slice(0, 8)}…
          </p>
          <Button
            size="sm"
            variant="secondary"
            isLoading={downloadPdf.isPending}
            onClick={() => downloadPdf.mutate()}
          >
            Export PDF
          </Button>
        </div>
      </div>

      <SessionPlanView sessionPlan={plan.session_plan} />
      <LessonNoteSection planVersionId={planVersionId} />
    </main>
  );
}
