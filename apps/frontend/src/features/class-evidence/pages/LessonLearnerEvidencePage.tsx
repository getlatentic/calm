import { useLearnerResults } from "@/features/learners/hooks/useLearnerResults";
import { useLessonHome } from "@/features/lesson-home/hooks/useLessonHome";
import { ContentSkeleton } from "@/shared/components/loading/LoadingSkeletons";
import { ErrorMessage } from "@/shared/components/ui/ErrorMessage";
import { RightPanel } from "@/shared/components/workspace/RightPanel";
import { WorkspacePage } from "@/shared/components/workspace/WorkspacePage";

import {
  AgentHint,
  BackLink,
  EvidenceHeader,
  EvidenceLayout,
  FooterLink,
  Muted,
} from "../components/EvidenceParts";
import { LearnerAnswersSection } from "../components/LearnerAnswersSection";
import { LearnerResultBlock, RevisionNoteCard } from "../components/LearnerResultBlocks";
import { lessonPageFacts, lessonSubtitle, resultsForLesson } from "../lib/lessonLearnerResult";

const AGENT_HINT = "Each material has its own chat with the agent. Open a material to talk to it.";

function LearnerLoadState({ isLoading, isError }: { isError: boolean; isLoading: boolean; }) {
  return (
    <>
      {isLoading && <ContentSkeleton label="Loading" />}
      {isError && <ErrorMessage>Couldn&apos;t load this learner.</ErrorMessage>}
    </>
  );
}

function LearnerLessonResult({
  facts,
  lessonPeriodId,
  studentId,
}: {
  facts: ReturnType<typeof lessonPageFacts>;
  lessonPeriodId: string;
  studentId: string;
}) {
  return (
    <>
      {facts.noResult && <Muted>This learner has no result on this lesson yet.</Muted>}

      {facts.test && <LearnerResultBlock objectives={facts.objectives} test={facts.test} />}

      {facts.test && <LearnerAnswersSection lessonPeriodId={lessonPeriodId} studentId={studentId} />}

      {facts.lesson && <RevisionNoteCard lesson={facts.lesson} />}
    </>
  );
}

/** One learner's result on one lesson, reached from the lesson's class evidence. */
export function LessonLearnerEvidencePage({
  lessonPeriodId,
  studentId,
}: {
  lessonPeriodId: string;
  studentId: string;
}) {
  const home = useLessonHome(lessonPeriodId);
  const learner = useLearnerResults(studentId);
  const found = learner.data ? resultsForLesson(learner.data, lessonPeriodId) : null;
  const facts = lessonPageFacts(found);
  const learnerName = learner.data?.full_name;
  const title = learnerName ?? "Learner";
  const subtitle = lessonSubtitle(home.lesson);
  const allResultsName = learnerName ?? "this learner";

  return (
    <WorkspacePage
      panel={
        <RightPanel
          agent={<AgentHint>{AGENT_HINT}</AgentHint>}
          needs={[]}
        />
      }
    >
      <EvidenceLayout>
        <BackLink href={`/app/lessons/${lessonPeriodId}/evidence`}>‹ Class evidence</BackLink>
        <EvidenceHeader subtitle={subtitle} title={title} />

        <LearnerLoadState isError={learner.isError} isLoading={learner.isLoading} />
        <LearnerLessonResult facts={facts} lessonPeriodId={lessonPeriodId} studentId={studentId} />

        <FooterLink href={`/app/learners/${studentId}`}>
          All of {allResultsName}&apos;s results
        </FooterLink>
      </EvidenceLayout>
    </WorkspacePage>
  );
}
