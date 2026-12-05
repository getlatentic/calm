import { Part2Review } from "@/features/study-review/Part2Review";
import { ContentSkeleton } from "@/shared/components/loading/LoadingSkeletons";
import { assertNever } from "@/shared/lib/assertNever";

import { useExperiment } from "../hooks/useExperiments";
import { objectiveStates } from "../lib/learnerState";
import { type LearnerCompareView, resolveLearnerCompare } from "./learnerPackCompare";
import { LearnerHeader, LearnerNotesLayout } from "./parts/LearnerNotesParts";
import { Panel } from "./parts/Panel";
import { MutedText, TextLink } from "./parts/Text";

type ReadyCompare = Extract<LearnerCompareView, { kind: "ready" }>;

type NotesReviewProps = {
  focalCase: ReadyCompare["focalCase"];
  learnerId: string;
  pair: ReadyCompare["pair"];
};

/** The side-by-side review once both notes exist; before that, a line saying so. */
function NotesReview({ learnerId, focalCase, pair }: NotesReviewProps) {
  if (!pair) {
    return (
      <Panel>
        <MutedText>This learner&apos;s two notes were not both made.</MutedText>
      </Panel>
    );
  }
  return (
    <Part2Review
      learnerId={learnerId}
      p0Id={pair.p0Id}
      p1Id={pair.p1Id}
      planVersionId={pair.planVersionId}
      states={objectiveStates(focalCase.learner_state_snapshot)}
    />
  );
}

/**
 * One focal learner's two revision notes compared, read only, as the study's raters compared
 * them: objective by objective, for the objectives the learner has marked class work for.
 */
export function LearnerPackComparePage({
  experimentId,
  learnerId,
}: {
  experimentId: string;
  learnerId: string;
}) {
  const experimentQuery = useExperiment(experimentId);
  const experiment = experimentQuery.data;
  const view = resolveLearnerCompare(experimentQuery.isLoading, experiment, learnerId);

  switch (view.kind) {
    case "loading":
      return <ContentSkeleton className="py-4" label="Loading" />;
    case "notFocal":
      return (
        <Panel className="space-y-2">
          <MutedText>This learner is not a focal learner of this experiment.</MutedText>
          <TextLink href={`/research/experiments/${experimentId}/h2`}>← Back to H2</TextLink>
        </Panel>
      );
    case "ready":
      return (
        <LearnerNotesLayout>
          <LearnerHeader experimentId={experimentId} focalCase={view.focalCase} />
          <NotesReview focalCase={view.focalCase} learnerId={learnerId} pair={view.pair} />
        </LearnerNotesLayout>
      );
    default:
      return assertNever(view);
  }
}
