import type { LearnerLesson, LearnerObjectiveResult, LearnerTest } from "@/features/learners/types";

import { BAND_LABEL } from "@/features/learners/lib/bands";
import { noteHref, scoreText } from "@/features/learners/lib/learnerResults";
import { buttonVariants } from "@/shared/components/ui/button";
import { Link } from "@/shared/router";

import { noteStatusText } from "../lib/lessonLearnerResult";
import { BlockSection, CardRow, RowDetail, RowText, RowTitle, ScoreLine, SmallMuted } from "./EvidenceParts";
import { ResultObjectives } from "./ResultObjectives";

/** The learner's score, band and objectives on one lesson. */
export function LearnerResultBlock({ test, objectives }: { objectives: LearnerObjectiveResult[]; test: LearnerTest; }) {
  const score = `Scored ${scoreText(test.correct, test.out_of)}`;
  const band = BAND_LABEL[test.band];
  const hasObjectives = objectives.length > 0;
  return (
    <BlockSection label="Result on this lesson">
      <ScoreLine band={band} score={score} />
      {test.entered_by && <SmallMuted>Entered on their behalf: {test.entered_by}</SmallMuted>}
      {hasObjectives && <ResultObjectives objectives={objectives} />}
    </BlockSection>
  );
}

/** Where the learner's revision note stands, with the way to open it once it exists. */
export function RevisionNoteCard({ lesson }: { lesson: LearnerLesson }) {
  const status = noteStatusText(lesson.revision_note);
  return (
    <CardRow label="Revision note">
      <RowText>
        <RowTitle>Their revision note</RowTitle>
        <RowDetail>{status}</RowDetail>
      </RowText>
      {lesson.revision_note_id && (
        <Link className={buttonVariants({ variant: "secondary", size: "sm" })} href={noteHref(lesson.revision_note_id)}>
          Open note
        </Link>
      )}
    </CardRow>
  );
}
