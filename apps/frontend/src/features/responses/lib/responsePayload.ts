import type { OnBehalfObjective } from "../api/onBehalf";

export type ScoreDraft = Partial<Record<string, { max: string; score: string; }>>;

/** What was typed as a number; blank is no number, not zero. */
function numberFrom(typed: string | undefined): number {
  return typed?.trim() ? Number(typed) : Number.NaN;
}

export function chosenPayload(answers: Record<string, string>) {
  return Object.entries(answers)
    .filter(([, option]) => option)
    .map(([item_id, selected_option]) => ({ item_id, selected_option }));
}

/** The objectives whose typed score is a number no larger than a positive maximum. */
export function scorePayload(objectives: OnBehalfObjective[], scores: ScoreDraft) {
  return objectives
    .map((objective) => {
      const draft = scores[objective.lesson_objective_id];
      return {
        lesson_objective_id: objective.lesson_objective_id,
        score: numberFrom(draft?.score),
        max_score: numberFrom(draft?.max),
      };
    })
    .filter((entry) => Number.isFinite(entry.score) && entry.max_score > 0 && entry.score <= entry.max_score);
}
