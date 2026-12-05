import type { LessonNoteManifest } from "@calm/react";

import { NoteText } from "@calm/react";

import { LessonObjective } from "./objectives";
import {
  ActivityList,
  CurriculumTarget,
  QuestionList,
  StepSummary,
  TaughtLayout,
  TaughtStep,
  TeacherNote,
} from "./ObjectiveTaughtParts";
import { taughtView } from "./reviewView";

/**
 * What the teacher taught for one objective, as the rating documents set it out: the curriculum
 * target, the step that taught it and what happened in it, the teacher's note for that step,
 * and the evaluation questions the teacher set on it.
 */
export function ObjectiveTaught({
  objective,
  note,
}: {
  note: LessonNoteManifest | undefined;
  objective: LessonObjective;
}) {
  const view = taughtView(objective, note);
  return (
    <TaughtLayout>
      {view.hasTarget && <CurriculumTarget text={view.target} />}
      {view.steps.map((row) => (
        <TaughtStep key={row.id}>
          <StepSummary content={row.content} title={row.title} />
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
