import type { ReactElement } from "react";

import { ContentSkeleton } from "@/shared/components/loading/LoadingSkeletons";
import { ErrorMessage } from "@/shared/components/ui/ErrorMessage";
import { assertNever } from "@/shared/lib/assertNever";

import type { LearnerAnswer, LearnerAnswers } from "../api/studyResults";

import { useLearnerAnswers } from "../hooks/useStudyResults";
import { answerFacts } from "../lib/answerFacts";
import { resolveAnswersView } from "../lib/evidenceViews";
import {
  AnswerCard,
  AnswerList,
  BlockSection,
  Body,
  Muted,
  SectionHeading,
  SmallMuted,
  Strong,
} from "./EvidenceParts";

const MISSED_ONLY = "Only the questions this learner got wrong were kept, so the ones they got right are not shown.";

function AnswerRow({ answer }: { answer: LearnerAnswer }) {
  const facts = answerFacts(answer);
  return (
    <AnswerCard>
      <SmallMuted>{answer.objective_text}</SmallMuted>
      <Body>{answer.question}</Body>
      <Body>
        <Strong>{facts.verdict}</Strong>
        {facts.given}
      </Body>
      {facts.showsCorrection && <Muted>Should be: {answer.correct_answer}</Muted>}
      {answer.misconception && <SmallMuted>Mistake shown: {answer.misconception}</SmallMuted>}
    </AnswerCard>
  );
}

function AnswersBlock({ answers }: { answers: LearnerAnswers }) {
  const missedOnly = answers.source === "missed_only";
  return (
    <BlockSection label="Their answers">
      <SectionHeading small>Their answers</SectionHeading>
      {missedOnly && <SmallMuted>{MISSED_ONLY}</SmallMuted>}
      <AnswerList>
        {answers.answers.map((answer, index) => (
          <AnswerRow key={`${index}-${answer.question}`} answer={answer} />
        ))}
      </AnswerList>
    </BlockSection>
  );
}

/** Every question the learner met on the lesson, with what they answered and what was right. */
export function LearnerAnswersSection({
  lessonPeriodId,
  studentId,
}: {
  lessonPeriodId: string;
  studentId: string;
}): null | ReactElement {
  const request = useLearnerAnswers(lessonPeriodId, studentId);
  const view = resolveAnswersView({ isLoading: request.isLoading, isError: request.isError, data: request.data });

  switch (view.kind) {
    case "answers":
      return <AnswersBlock answers={view.answers} />;
    case "failed":
      return <ErrorMessage>Couldn&apos;t load their answers.</ErrorMessage>;
    case "loading":
      return <ContentSkeleton label="Loading their answers" />;
    case "none":
      return null;
    default:
      return assertNever(view);
  }
}
