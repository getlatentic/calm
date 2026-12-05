import { LessonContentCard } from "@/features/content/components/LessonContentCard";
import { assertNever } from "@/shared/lib/assertNever";

import { ExperimentAssessmentGate } from "../components/ExperimentAssessmentGate";
import { ExperimentBasePackGate } from "../components/ExperimentBasePackGate";
import { ExperimentLessonNoteGate } from "../components/ExperimentLessonNoteGate";
import { ExperimentPlanGate } from "../components/ExperimentPlanGate";
import { LessonPrepChecklist } from "../components/LessonPrepChecklist";
import { IntroHeader } from "./parts/IntroHeader";
import { LoadingPanel } from "./parts/LoadingPanel";
import { Panel } from "./parts/Panel";
import { TeacherPage } from "./parts/TeacherPage";
import { BackLink, MutedText } from "./parts/Text";
import { lessonPrepView, type LessonPrepView } from "./lessonPrepView";
import { useLessonPrep } from "./useLessonPrep";

/** The class revision note of an experiment's lesson is its C4 pack, which step 5 builds. */
const MADE_BY_THE_JOURNEY = {
  "revision-note": "Made by “Create the class revision note” above, once your lesson note is accepted.",
} as const;

type ReadyPrep = Extract<LessonPrepView, { kind: "ready" }>;
type PrepProgress = Pick<ReturnType<typeof useLessonPrep>, "studentNotes" | "assessment">;

function LessonPrepWorkspace({ view, progress }: { view: ReadyPrep; progress: PrepProgress }) {
  const { experiment, heading, contentPlanVersionId } = view;
  return (
    <>
      <IntroHeader eyebrow="Lesson preparation" title={heading.name}>
        <MutedText>{heading.where}</MutedText>
      </IntroHeader>

      <Panel className="space-y-5">
        <LessonPrepChecklist
          experiment={experiment}
          studentNotes={progress.studentNotes}
          assessment={progress.assessment}
        />
        <ExperimentPlanGate
          experimentId={experiment.experiment_id}
          planVersionId={experiment.plan_version_id}
          baselineApprovedBy={experiment.baseline_approved_by}
          navigateToReviewOnAuthor
        />
        <ExperimentLessonNoteGate experiment={experiment} />
        <ExperimentBasePackGate experiment={experiment} />
        <ExperimentAssessmentGate experiment={experiment} assessment={progress.assessment} />
      </Panel>
      {contentPlanVersionId && (
        <LessonContentCard planVersionId={contentPlanVersionId} madeElsewhere={MADE_BY_THE_JOURNEY} />
      )}
    </>
  );
}

function LessonPrepBody({ view, progress }: { view: LessonPrepView; progress: PrepProgress }) {
  switch (view.kind) {
    case "loading":
      return <LoadingPanel label="Loading lesson" />;
    case "ready":
      return <LessonPrepWorkspace view={view} progress={progress} />;
    default:
      return assertNever(view);
  }
}

/**
 * One lesson's preparation workspace: the full step-by-step checklist plus the
 * action card for whichever step is current (author/accept the plan, review the
 * class revision note). Reached by opening a lesson from the "Lessons to prepare"
 * list. The research conditions run in the background and never surface here.
 */
export function TeacherLessonPrepPage({ experimentId }: { experimentId: string }) {
  const { experiment, isLoading, studentNotes, assessment } = useLessonPrep(experimentId);
  const view = lessonPrepView(experiment, isLoading);

  return (
    <TeacherPage>
      <BackLink href="/app/experiment-plans">← All lessons to prepare</BackLink>
      <LessonPrepBody view={view} progress={{ studentNotes, assessment }} />
    </TeacherPage>
  );
}
