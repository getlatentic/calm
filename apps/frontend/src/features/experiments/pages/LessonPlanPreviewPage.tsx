import { Link } from "@/shared/router";

import { Button } from "@/shared/components/ui/button";
import { Card, CardContent } from "@/shared/components/ui/card";
import { LessonNoteSection } from "@/features/content/components/LessonNoteSection";
import { SessionPlanView } from "@/features/lesson-plan/components/SessionPlanView";
import { usePlanVersion } from "@/features/lesson-plan/hooks/usePlanVersion";

import { useDownloadLessonPlanPdf } from "../hooks/useDownloadLessonPlanPdf";
import { useExperiment } from "../hooks/useExperiments";
import { ContentSkeleton } from "@/shared/components/loading/LoadingSkeletons";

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

  const planQuery = usePlanVersion(planVersionId);
  const downloadPdf = useDownloadLessonPlanPdf(planVersionId);

  if (experimentQuery.isLoading || planQuery.isLoading) {
    return (
      <main className="w-full py-4">
        <Card><CardContent>
          <ContentSkeleton label="Loading lesson plan" />
        </CardContent></Card>
      </main>
    );
  }

  if (!experiment) {
    return (
      <main className="w-full py-4">
        <Card><CardContent>
          <p className="text-sm text-muted-foreground">Experiment not found.</p>
        </CardContent></Card>
      </main>
    );
  }

  if (!planVersionId) {
    return (
      <main className="w-full py-4">
        <Card><CardContent className="space-y-2">
          <h1 className="text-xl font-semibold text-foreground">No lesson plan attached</h1>
          <p className="text-sm text-muted-foreground">
            This experiment doesn&apos;t reference a lesson-plan version yet.
          </p>
        </CardContent></Card>
      </main>
    );
  }

  if (planQuery.isError || !planQuery.data) {
    return (
      <main className="w-full py-4">
        <Card><CardContent className="space-y-2">
          <h1 className="text-xl font-semibold text-foreground">Couldn&apos;t load the lesson plan</h1>
          <p className="text-sm text-muted-foreground">Plan version: {planVersionId}</p>
          <Link
            className="text-sm font-semibold text-primary hover:underline"
            href={`/research/experiments/${experimentId}`}
          >
            Back to Overview
          </Link>
        </CardContent></Card>
      </main>
    );
  }

  const plan = planQuery.data;
  return (
    <main className="flex w-full flex-col gap-6 py-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <h2 className="text-lg font-semibold text-foreground" title={plan.version_id ?? planVersionId}>
          Lesson plan
        </h2>
        <Button
          variant="link"
          disabled={downloadPdf.isPending}
          onClick={() => downloadPdf.mutate()}
          className="h-auto px-0 font-normal text-muted-foreground hover:text-foreground hover:no-underline"
        >
          {downloadPdf.isPending ? "Exporting…" : "PDF"}
        </Button>
      </div>

      <SessionPlanView sessionPlan={plan.session_plan} />
      <LessonNoteSection planVersionId={planVersionId} steps={plan.session_plan.steps} />
    </main>
  );
}
