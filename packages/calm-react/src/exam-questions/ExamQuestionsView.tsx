import { Pager } from "../controls/Pager";
import { humanNumber } from "../lib/humanNumber";
import { EmptyNote } from "../layout/NoteParts";

import { groupSummary, marksLabel, questionsByObjective, type ExamQuestion, type ObjectiveQuestions } from "./examQuestions";
import type { EngineManifest } from "../content-types";
import { NoteText } from "../text/NoteText";
import {
  AnswerDetails,
  AnswerPart,
  MarksTag,
  ObjectiveCard,
  ObjectiveCount,
  ObjectiveHeader,
  ObjectiveTitle,
  QuestionItem,
  QuestionList,
  QuestionNumber,
  QuestionRow,
  QuestionText,
} from "./ExamParts";

function Answers({ question }: { question: ExamQuestion }) {
  const hasAnswer = question.answer !== "";
  const hasScheme = question.markingScheme !== "";
  const hasDetails = hasAnswer || hasScheme;
  if (!hasDetails) return null;
  return (
    <AnswerDetails>
      {hasAnswer && (
        <AnswerPart label="Answer">
          <NoteText text={question.answer} />
        </AnswerPart>
      )}
      {hasScheme && (
        <AnswerPart label="Marking scheme">
          <NoteText text={question.markingScheme} />
        </AnswerPart>
      )}
    </AnswerDetails>
  );
}

function Question({ question, position }: { question: ExamQuestion; position: number }) {
  const marks = marksLabel(question);
  const hasMarks = marks !== null;
  return (
    <QuestionItem>
      <QuestionRow>
        <QuestionNumber>{humanNumber(position)}.</QuestionNumber>
        <QuestionText>
          <NoteText text={question.question} />
        </QuestionText>
        {hasMarks && <MarksTag>{marks}</MarksTag>}
      </QuestionRow>
      <Answers question={question} />
    </QuestionItem>
  );
}

function ObjectivePage({ group }: { group: ObjectiveQuestions }) {
  return (
    <ObjectiveCard>
      <ObjectiveHeader>
        <ObjectiveTitle>{group.label}</ObjectiveTitle>
        <ObjectiveCount>{groupSummary(group)}</ObjectiveCount>
      </ObjectiveHeader>
      <QuestionList>
        {group.questions.map((question, at) => (
          <Question key={at} question={question} position={at} />
        ))}
      </QuestionList>
    </ObjectiveCard>
  );
}

/** Exam questions, an objective at a time: each question numbered, with its marks; the answer on request. */
export function ExamQuestionsView({ manifest }: { manifest: EngineManifest }) {
  const groups = questionsByObjective(manifest);
  if (groups.length === 0) return <EmptyNote>There are no exam questions yet.</EmptyNote>;

  return (
    <Pager count={groups.length} label="Objective">
      {(index) => <ObjectivePage group={groups[index]} />}
    </Pager>
  );
}
