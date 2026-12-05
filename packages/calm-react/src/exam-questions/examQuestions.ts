import type { EngineManifest } from "../content-types";

export type ExamQuestion = {
  answer: string;
  markingScheme: string;
  marks: null | number;
  question: string;
};

export type ObjectiveQuestions = {
  /** The objective the questions are for. */
  label: string;
  questions: ExamQuestion[];
  totalMarks: number;
  unitId: string;
};

const text = (value: unknown): string =>
  typeof value === "string" ? value.trim() : "";

const marksOf = (value: unknown): null | number =>
  typeof value === "number" && Number.isFinite(value) ? value : null;

/** The exam questions of a draft, one group for each objective, in the order written. */
export function questionsByObjective(
  manifest: EngineManifest,
): ObjectiveQuestions[] {
  return manifest.sections.map((section) => {
    const written = (section.part as { questions?: unknown }).questions;
    const questions = (Array.isArray(written) ? written : [])
      .filter(
        (entry): entry is Record<string, unknown> =>
          typeof entry === "object" && entry !== null,
      )
      .map((entry) => ({
        question: text(entry.question),
        marks: marksOf(entry.marks),
        answer: text(entry.answer),
        markingScheme: text(entry.marking_scheme),
      }));
    return {
      unitId: section.unit_id,
      label: section.label,
      questions,
      totalMarks: questions.reduce(
        (sum, question) => sum + (question.marks ?? 0),
        0,
      ),
    };
  });
}

/** "2 marks", or "1 mark". */
export const marksText = (marks: number): string =>
  `${marks} ${marks === 1 ? "mark" : "marks"}`;

/** "3 questions · 5 marks": what an objective's page holds. */
export function groupSummary(group: ObjectiveQuestions): string {
  const count = group.questions.length;
  return `${count} ${count === 1 ? "question" : "questions"} · ${marksText(group.totalMarks)}`;
}

/** A question's marks as it shows them, or null when it carries none. */
export const marksLabel = (question: ExamQuestion): null | string =>
  question.marks === null ? null : marksText(question.marks);
