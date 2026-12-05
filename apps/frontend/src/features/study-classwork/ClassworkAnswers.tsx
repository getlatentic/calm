import { NoteText } from "@calm/react";

import { Badge } from "@/shared/components/ui/badge";

import type { LearnerClasswork } from "./types";

import {
  ExpectedAnswer,
  Misconception,
  MutedNote,
  QuestionHeader,
  QuestionItem,
  QuestionList,
  QuestionNumber,
  Working,
} from "./ClassworkParts";
import { type MarkView, type QuestionRow, questionRows } from "./classworkView";

function Mark({ mark }: { mark: MarkView }) {
  return <Badge variant={mark.variant}>{mark.label}</Badge>;
}

function QuestionEntry({ row }: { row: QuestionRow }) {
  return (
    <QuestionItem>
      <QuestionHeader>
        <QuestionNumber>Question {row.n}</QuestionNumber>
        <Mark mark={row.mark} />
      </QuestionHeader>
      <NoteText text={row.text} />
      {row.hasExpected && (
        <ExpectedAnswer>
          Expected answer:
          <NoteText text={row.expected} />
        </ExpectedAnswer>
      )}
      {row.hasWorking && (
        <Working>
          <NoteText text={row.working} />
        </Working>
      )}
      {row.hasMisconception && (
        <Misconception>
          <span className="font-mono text-xs">{row.misconceptionCode}</span>
          {row.misconceptionNote}
        </Misconception>
      )}
    </QuestionItem>
  );
}

/**
 * A learner's classwork on one objective, read only: each question on it, the answer the study
 * took as right, the learner's working as the teacher marked it, and the misconception the
 * researcher read in it.
 */
export function ClassworkAnswers({ classwork, objectiveId }: { classwork: LearnerClasswork; objectiveId: string }) {
  const rows = questionRows(classwork, objectiveId);
  if (rows.length === 0) {
    return <MutedNote>No class work question was set on it.</MutedNote>;
  }
  return (
    <QuestionList>
      {rows.map((row) => (
        <QuestionEntry key={row.n} row={row} />
      ))}
    </QuestionList>
  );
}
