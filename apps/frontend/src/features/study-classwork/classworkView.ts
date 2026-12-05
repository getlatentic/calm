import type { ClassworkAnswer, LearnerClasswork } from "./types";

type MarkVariant = "secondary" | "success" | "warning";

export type MarkView = { label: string; variant: MarkVariant };

export type QuestionRow = {
  /** Empty when the study holds no expected answer; likewise for working and misconception. */
  expected: string;
  hasExpected: boolean;
  hasMisconception: boolean;
  hasWorking: boolean;
  mark: MarkView;
  misconceptionCode: string;
  misconceptionNote: string;
  n: number;
  text: string;
  working: string;
};

const MARK_VARIANT: Record<string, MarkVariant> = {
  correct: "success",
  incorrect: "warning",
};

export function markView(answer: ClassworkAnswer | undefined): MarkView {
  if (!answer) {
    return { label: "not attempted", variant: "secondary" };
  }
  const unclear = answer.uncertain ? " (mark unclear)" : "";
  return { label: `${answer.mark}${unclear}`, variant: MARK_VARIANT[answer.mark] ?? "secondary" };
}

/** The questions set on one objective, each with the learner's marked answer and what to show of it. */
export function questionRows(classwork: LearnerClasswork, objectiveId: string): QuestionRow[] {
  const answers = new Map((classwork.script?.answers ?? []).map((answer) => [answer.n, answer]));
  return classwork.questions
    .filter((question) => question.lesson_objective_id === objectiveId)
    .map((question) => {
      const answer = answers.get(question.n);
      const expected = question.answer ?? "";
      const working = answer?.working ?? "";
      const misconceptionCode = answer?.misconception_code ?? "";
      const why = answer?.misconception_why ?? "";
      return {
        n: question.n,
        text: question.text,
        expected,
        working,
        misconceptionCode,
        misconceptionNote: why ? ` — ${why}` : "",
        hasExpected: Boolean(expected),
        hasWorking: Boolean(working),
        hasMisconception: Boolean(misconceptionCode),
        mark: markView(answer),
      };
    });
}

/** The objectives that have at least one class work question. */
export function objectivesWithQuestions<T extends { id: string }>(
  classwork: LearnerClasswork,
  objectives: readonly T[],
): T[] {
  const asked = new Set(classwork.questions.map((question) => question.lesson_objective_id));
  return objectives.filter((objective) => asked.has(objective.id));
}

/** The line above the objectives: the teacher's total, or that the script is missing. */
export function scriptNote(classwork: LearnerClasswork): string {
  if (!classwork.script) {
    return "This learner's script was not captured.";
  }
  return `Teacher's total: ${classwork.script.teacher_total}`;
}
