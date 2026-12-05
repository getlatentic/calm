import { useQuery } from "@tanstack/react-query";

import { ContentSkeleton } from "@/shared/components/loading/LoadingSkeletons";
import { assertNever } from "@/shared/lib/assertNever";

import type { DiagnosticQuestions } from "../lib/experiments";

import { useExperiment } from "../hooks/useExperiments";
import { getDiagnosticQuestions } from "../lib/api";
import { resolveAssessmentPreview } from "./assessmentPreview";
import {
  AssessmentHeader,
  AssessmentLayout,
  assessmentPlace,
  ObjectiveList,
} from "./parts/AssessmentParts";
import { MessagePage } from "./parts/MessagePage";
import { Panel } from "./parts/Panel";
import { MutedText, NoticeTitle, TextLink } from "./parts/Text";

function ObjectivesOrEmpty({ objectives }: { objectives: DiagnosticQuestions["objectives"] }) {
  if (objectives.length === 0) {
    return (
      <Panel>
        <MutedText>No items yet.</MutedText>
      </Panel>
    );
  }
  return <ObjectiveList objectives={objectives} />;
}

function ReadyAssessment({ diagnostic }: { diagnostic: DiagnosticQuestions }) {
  return (
    <AssessmentLayout>
      <AssessmentHeader place={assessmentPlace(diagnostic)} />
      <ObjectivesOrEmpty objectives={diagnostic.objectives} />
    </AssessmentLayout>
  );
}

/**
 * Researcher-facing READ-ONLY preview of the exit-ticket diagnostic the
 * students take. Renders the MCQ items grouped by lesson objective — same
 * data the student takes in `/learn/exit-assessment`, but without the
 * answer-capture controls and with all options visible (no answer key —
 * the diagnostic items don't carry answers in this payload).
 */
export function AssessmentPreviewPage({ experimentId }: { experimentId: string }) {
  const experimentQuery = useExperiment(experimentId);
  const experiment = experimentQuery.data;
  const planVersionId = experiment?.plan_version_id;

  const diagnosticQuery = useQuery({
    queryKey: ["diagnostic-questions", planVersionId],
    queryFn: () => getDiagnosticQuestions(planVersionId ?? ""),
    enabled: Boolean(planVersionId),
  });

  const view = resolveAssessmentPreview({
    loading: experimentQuery.isLoading || diagnosticQuery.isLoading,
    experiment,
    planVersionId,
    diagnostic: diagnosticQuery.data,
    diagnosticFailed: diagnosticQuery.isError,
  });

  switch (view.kind) {
    case "loading":
      return (
        <MessagePage>
          <ContentSkeleton label="Loading exit assessment" />
        </MessagePage>
      );
    case "noAssessment":
      return (
        <MessagePage spaced>
          <NoticeTitle>No exit assessment for this plan yet</NoticeTitle>
          <MutedText>The diagnostic items are derived once the lesson plan is approved.</MutedText>
          <TextLink href={`/research/experiments/${experimentId}`}>Back to Overview</TextLink>
        </MessagePage>
      );
    case "noPlan":
      return (
        <MessagePage>
          <MutedText>No experiment or lesson plan to preview.</MutedText>
        </MessagePage>
      );
    case "ready":
      return <ReadyAssessment diagnostic={view.diagnostic} />;
    default:
      return assertNever(view);
  }
}
