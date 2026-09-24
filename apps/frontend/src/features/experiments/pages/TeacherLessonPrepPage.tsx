import { Link } from "@/shared/router";

import { Card } from "@/shared/components/ui/Card";

import { LessonMaterialsCard } from "@/features/materials/components/LessonMaterialsCard";

import { ExperimentAssessmentGate } from "../components/ExperimentAssessmentGate";
import { ExperimentBasePackGate } from "../components/ExperimentBasePackGate";
import { ExperimentPlanGate } from "../components/ExperimentPlanGate";
import { LessonPrepChecklist } from "../components/LessonPrepChecklist";
import { useAssessmentStatus } from "../hooks/useAssessmentStatus";
import { useExperimentSummary } from "../hooks/useExperiments";
import { usePendingStudentNotes } from "../hooks/usePendingStudentNotes";
import { experimentTitle } from "../lib/experiments";

/**
 * One lesson's preparation workspace: the full step-by-step checklist plus the
 * action card for whichever step is current (author/accept the plan, review the
 * class review note). Reached by opening a lesson from the "Lessons to prepare"
 * list. The research conditions run in the background and never surface here.
 */
export function TeacherLessonPrepPage({ experimentId }: { experimentId: string }) {
  const experimentQuery = useExperimentSummary(experimentId);
  const pendingNotesQuery = usePendingStudentNotes(true);
  const experiment = experimentQuery.data;
  const planVersionId = experiment?.plan_version_id ?? null;
  const assessmentQuery = useAssessmentStatus(planVersionId ? [planVersionId] : [], true);

  const pendingStudentNotes =
    planVersionId != null
      ? (pendingNotesQuery.data ?? []).filter((note) => note.plan_version_id === planVersionId)
          .length
      : 0;
  const assessmentRow = (assessmentQuery.data ?? []).find(
    (row) => row.plan_version_id === planVersionId,
  );
  const assessment = {
    ready: Boolean(assessmentRow?.has_assessment),
    sent: Boolean(assessmentRow?.released),
  };

  return (
    <main className="mx-auto flex w-full max-w-3xl flex-col gap-5 px-6 py-8">
      <Link
        href="/research/teacher/experiment-plans"
        className="text-sm text-(--accent-deep) hover:underline"
      >
        ← All lessons to prepare
      </Link>

      {experimentQuery.isLoading || !experiment ? (
        <Card padding="lg">
          <p className="text-sm text-(--muted)">Loading lesson…</p>
        </Card>
      ) : (
        <>
          <header className="space-y-1">
            <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-(--accent-deep)">
              Lesson preparation
            </p>
            <h1 className="text-2xl font-semibold text-(--ink)">{experimentTitle(experiment)}</h1>
            <p className="text-sm text-(--muted)">
              {[experiment.subject_name, experiment.grade_level].filter(Boolean).join(" · ")}
            </p>
          </header>

          <Card padding="lg" className="space-y-5">
            <LessonPrepChecklist
              experiment={experiment}
              pendingStudentNotes={pendingStudentNotes}
              assessment={assessment}
            />
            <ExperimentPlanGate
              experimentId={experiment.experiment_id}
              planVersionId={experiment.plan_version_id}
              baselineApprovedBy={experiment.baseline_approved_by}
              navigateToReviewOnAuthor
            />
            <ExperimentBasePackGate experiment={experiment} />
            <ExperimentAssessmentGate experiment={experiment} assessment={assessment} />
          </Card>
          {experiment.plan_version_id && experiment.baseline_approved_by ? (
            <LessonMaterialsCard
              state={{
                experimentId: experiment.experiment_id,
                planVersionId: experiment.plan_version_id,
                reviewPack: {
                  ready: experiment.readiness.base_pack_ready,
                  approved: Boolean(experiment.readiness.base_pack_approved),
                  artefactId: experiment.readiness.base_pack_artefact_id ?? null,
                },
                classTest: { ready: assessment.ready, sent: assessment.sent },
              }}
            />
          ) : null}
        </>
      )}
    </main>
  );
}
