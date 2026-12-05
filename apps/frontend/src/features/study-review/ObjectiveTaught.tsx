import { NoteText } from "@calm/react";
import type { LessonNoteManifest } from "@calm/react";

import { LessonObjective } from "./objectives";
import { taughtView } from "./reviewView";
import {
  ActivityList,
  CurriculumTarget,
  QuestionList,
  StepSummary,
  TaughtLayout,
  TaughtStep,
  TeacherNote,
} from "./ObjectiveTaughtParts";

/**
 * What the teacher taught for one objective, as the rating documents set it out: the curriculum
 * target, the step that taught it and what happened in it, the teacher's note for that step,
 * and the evaluation questions the teacher set on it.
 */
export function ObjectiveTaught({
  objective,
  note,
}: {
  objective: LessonObjective;
  note: LessonNoteManifest | undefined;
}) {
  const view = taughtView(objective, note);
  return (
    <TaughtLayout>
      {view.hasTarget && <CurriculumTarget text={view.target} />}
      {view.steps.map((row) => (
        <TaughtStep key={row.id}>
          <StepSummary title={row.title} content={row.content} />
          {row.hasActivities && (
            <ActivityList>
              {row.activities.map((activity) => (
                <li key={`${activity.who}-${activity.what}`}>
                  The {activity.who} {activity.what}
                </li>
              ))}
            </ActivityList>
          )}
          {row.hasBody && (
            <TeacherNote>
              <NoteText text={row.body} />
            </TeacherNote>
          )}
        </TaughtStep>
      ))}
      {view.hasQuestions && (
        <QuestionList>
          {objective.questions.map((question) => (
            <li key={question.id}>
              <NoteText text={question.question} />
            </li>
          ))}
        </QuestionList>
      )}
    </TaughtLayout>
  );
}
