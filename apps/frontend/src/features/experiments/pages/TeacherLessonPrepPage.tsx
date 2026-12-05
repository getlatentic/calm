import { LessonContentCard } from "@/features/content/components/LessonContentCard";
import { assertNever } from "@/shared/lib/assertNever";

import { ExperimentAssessmentGate } from "../components/ExperimentAssessmentGate";
import { ExperimentBasePackGate } from "../components/ExperimentBasePackGate";
import { ExperimentLessonNoteGate } from "../components/ExperimentLessonNoteGate";
import { ExperimentPlanGate } from "../components/ExperimentPlanGate";
import { LessonPrepChecklist } from "../components/LessonPrepChecklist";
import { lessonPrepView, type LessonPrepView } from "./lessonPrepView";
import { IntroHeader } from "./parts/IntroHeader";
import { LoadingPanel } from "./parts/LoadingPanel";
import { Panel } from "./parts/Panel";
import { TeacherPage } from "./parts/TeacherPage";
import { BackLink, MutedText } from "./parts/Text";
import { useLessonPrep } from "./useLessonPrep";

/** The class revision note of an experiment's lesson is its C4 pack, which step 5 builds. */
const MADE_BY_THE_JOURNEY = {
  "revision-note": "Made by “Create the class revision note” above, once your lesson note is accepted.",
} as const;

type ReadyPrep = Extract<LessonPrepView, { kind: "ready" }>;
type PrepProgress = Pick<ReturnType<typeof useLessonPrep>, "assessment" | "studentNotes">;

function LessonPrepWorkspace({ view, progress }: { progress: PrepProgress; view: ReadyPrep; }) {
  const { experiment, heading, contentPlanVersionId } = view;
  return (
    <>
      <IntroHeader eyebrow="Lesson preparation" title={heading.name}>
        <MutedText>{heading.where}</MutedText>
      </IntroHeader>

      <Panel className="space-y-5">
        <LessonPrepChecklist
          assessment={progress.assessment}
          experiment={experiment}
          studentNotes={progress.studentNotes}
        />
        <ExperimentPlanGate
          navigateToReviewOnAuthor
          baselineApprovedBy={experiment.baseline_approved_by}
          experimentId={experiment.experiment_id}
          planVersionId={experiment.plan_version_id}
        />
        <ExperimentLessonNoteGate experiment={experiment} />
        <ExperimentBasePackGate experiment={experiment} />
        <ExperimentAssessmentGate assessment={progress.assessment} experiment={experiment} />
      </Panel>
      {contentPlanVersionId && (
        <LessonContentCard madeElsewhere={MADE_BY_THE_JOURNEY} planVersionId={contentPlanVersionId} />
      )}
    </>
  );
}

function LessonPrepBody({ view, progress }: { progress: PrepProgress; view: LessonPrepView; }) {
  switch (view.kind) {
    case "loading":
      return <LoadingPanel label="Loading lesson" />;
    case "ready":
      return <LessonPrepWorkspace progress={progress} view={view} />;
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
      <LessonPrepBody progress={{ studentNotes, assessment }} view={view} />
    </TeacherPage>
  );
}
