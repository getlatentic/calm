import type { ExitAssessmentObjective, LessonVersionSummary } from "@/features/student/api/exitAssessment";

export type QuestionView = {
  /** Where the answer sits in the form's flat answer list. */
  fieldIndex: number;
  itemId: string;
  number: number;
  options: [string, string][];
  stem: string;
};

export type SubmittedView = {
  note: string;
  tallies: { id: string; text: string }[];
  tallyHidden: boolean;
  title: string;
};

type Tally = { answered: number; total: number };

/** "Biology · Week 3": the lesson's subject, with its week when it has one. */
export function lessonChoiceLabel(lesson: Pick<LessonVersionSummary, "subject" | "week">): string {
  return lesson.week ? `${lesson.subject} · Week ${lesson.week}` : lesson.subject;
}

/** What names an objective on screen: its text, or its id when it has none. */
export function objectiveTitle(objective: ExitAssessmentObjective): string {
  return objective.objective_text ?? objective.lesson_objective_id;
}

/** Every question of every objective in one list, numbered from 1 across objectives. */
export function numberedQuestions(
  objectives: readonly ExitAssessmentObjective[],
  itemOffsets: readonly number[],
): QuestionView[] {
  return objectives.flatMap((objective, objectiveIndex) =>
    objective.items.map((item, itemIndex) => {
      const fieldIndex = (itemOffsets[objectiveIndex] ?? 0) + itemIndex;
      return {
        itemId: item.item_id,
        fieldIndex,
        number: fieldIndex + 1,
        stem: item.stem,
        options: Object.entries(item.options),
      };
    }),
  );
}

const SUBMITTED = {
  fresh: {
    title: "Recorded ✓ — your answers were graded.",
    note: "Your personalised revision note is being prepared. It will appear in your lessons once your teacher has reviewed and approved it.",
  },
  earlier: {
    title: "You have already taken this assessment.",
    note: "Your personalised revision note appears in your lessons once your teacher approves it.",
  },
};

/** The panel after submitting: the headline, the note about review, and a tally for each objective that has one. */
export function submittedView(
  objectives: readonly ExitAssessmentObjective[],
  answeredByObjective: Partial<Record<string, Tally>>,
  alreadySubmitted: boolean,
): SubmittedView {
  const words = alreadySubmitted ? SUBMITTED.earlier : SUBMITTED.fresh;
  return {
    ...words,
    tallyHidden: alreadySubmitted,
    tallies: objectives.flatMap((objective, index) => {
      const tally = answeredByObjective[objective.lesson_objective_id];
      if (!tally) {
        return [];
      }
      const name = objective.objective_text ?? `Objective ${index + 1}`;
      return [{ id: objective.lesson_objective_id, text: `${tally.answered}/${tally.total} answered: ${name}` }];
    }),
  };
}
