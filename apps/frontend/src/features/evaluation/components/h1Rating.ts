import { z } from "zod";

import { nonEmpty } from "@/shared/lib/nonEmpty";

import { EvaluationNoteFields, H1PacketDetail } from "../types";
import { noteText } from "./noteText";

export const H1_SCORE_OPTIONS = [
  { value: 1, label: "1 Poor" },
  { value: 2, label: "2 Weak" },
  { value: 3, label: "3 Adequate" },
  { value: 4, label: "4 Strong" },
  { value: 5, label: "5 Excellent" },
];

export const H1_BLOCKED_MESSAGE = "Select a score for each criterion before saving";

export const h1Schema = z.object({
  rubric_scores: z.record(z.string(), z.number().int().min(1).max(5).optional()),
  notes: z.object({
    strengths: z.string().optional(),
    concerns: z.string().optional(),
    recommendation: z.string().optional(),
    major_issues: z.array(z.string()).optional(),
    major_issue_other: z.string().optional(),
  }),
});

export type H1FormValues = z.infer<typeof h1Schema>;

export type H1View = { kind: "locked"; rows: H1LockedRow[] } | { kind: "open" };

export type H1LockedRow = { criterionId: string; label: string; score: null | number };

const isValidH1Score = (value: unknown): value is number =>
  typeof value === "number" && Number.isInteger(value) && value >= 1 && value <= 5;

const criterionLabel = (criterion: H1PacketDetail["rubric"][number]) =>
  nonEmpty(criterion.display_label) ?? criterion.label;

export const h1CriterionLabels = (detail: H1PacketDetail) =>
  detail.rubric.map((criterion) => ({
    criterionId: criterion.criterion_id,
    label: criterionLabel(criterion),
  }));

/** A packet that already has a rating is locked: each candidate is rated once, on its own. */
export const h1View = (detail: H1PacketDetail): H1View => {
  const existing = detail.existing_rating;
  if (!existing) {
    return { kind: "open" };
  }
  return {
    kind: "locked",
    rows: h1CriterionLabels(detail).map(({ criterionId, label }) => ({
      criterionId,
      label,
      score: existing.rubric_scores[criterionId] ?? null,
    })),
  };
};

export const canSaveH1 = (detail: H1PacketDetail, scores: Record<string, number | undefined> | undefined): boolean =>
  detail.rubric.every((criterion) => isValidH1Score(scores?.[criterion.criterion_id]));

type ExistingNotes = NonNullable<H1PacketDetail["existing_rating"]>["notes"];

const h1NoteDefaults = (notes: ExistingNotes): H1FormValues["notes"] => {
  const saved: Partial<Record<string, unknown>> = notes ?? {};
  return {
    strengths: noteText(saved.strengths),
    concerns: noteText(saved.concerns),
    recommendation: noteText(saved.recommendation),
    major_issues: Array.isArray(saved.major_issues) ? (saved.major_issues as string[]) : [],
    major_issue_other: noteText(saved.major_issue_other),
  };
};

const h1ScoreDefaults = (detail: H1PacketDetail): H1FormValues["rubric_scores"] => {
  const scores = detail.existing_rating?.rubric_scores;
  return Object.fromEntries(
    detail.rubric.map((criterion) => [criterion.criterion_id, scores?.[criterion.criterion_id] ?? undefined]),
  );
};

export const h1DefaultValues = (detail: H1PacketDetail): H1FormValues => ({
  rubric_scores: h1ScoreDefaults(detail),
  notes: h1NoteDefaults(detail.existing_rating?.notes),
});

/** The detail text of "other" is kept only while "other" is ticked. */
export const h1NotesPayload = (notes: H1FormValues["notes"]): EvaluationNoteFields => {
  const majorIssues = notes.major_issues ?? [];
  return {
    ...notes,
    major_issues: majorIssues,
    major_issue_other: majorIssues.includes("other") ? notes.major_issue_other : undefined,
  };
};

export const h1ScoresPayload = (detail: H1PacketDetail, values: H1FormValues): Record<string, number> =>
  Object.fromEntries(
    detail.rubric.map((criterion): [string, number] => {
      const score = values.rubric_scores[criterion.criterion_id];
      if (score === undefined) {
        throw new Error(`No score for the criterion "${criterion.criterion_id}".`);
      }
      return [criterion.criterion_id, score];
    }),
  );

export const toggled = (selected: string[], key: string): string[] =>
  selected.includes(key) ? selected.filter((value) => value !== key) : [...selected, key];
