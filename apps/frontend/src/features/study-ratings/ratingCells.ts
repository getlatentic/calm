import { judgementLabel } from "./ratingGrid";
import type { ComparativeJudgement, CriterionScore, RatingDocument } from "./types";

export type RatingCell = { verdict: string; title: string | undefined; comment: string | null };

const NO_ANSWER = "—";

export function raterColumns(raters: readonly string[], names: ReadonlyMap<string, string>): string[] {
  return raters.map((rater) => names.get(rater) ?? rater);
}

export function scoreCell(score: CriterionScore | undefined): RatingCell {
  return {
    verdict: score ? `${score.score} / 5` : NO_ANSWER,
    title: undefined,
    comment: score?.comment ?? null,
  };
}

export function judgementCell(judgement: ComparativeJudgement | undefined): RatingCell {
  return {
    verdict: judgement ? judgementLabel(judgement) : NO_ANSWER,
    title: judgement ? `${judgement.choice} (P1 was ${judgement.shown_as})` : undefined,
    comment: judgement?.comment ?? null,
  };
}

const SHORT: Record<RatingDocument["state"], string | null> = {
  complete: null,
  partial: "partly answered",
  untouched: "returned unanswered",
};

export type RaterSetView = {
  name: string;
  detail: string;
  shortfall: string | null;
  closingComment: string | null;
};

const PAIRING: Record<"A" | "B", string> = { A: "A: P1 · B: P0", B: "A: P0 · B: P1" };

export function raterSetView(document: RatingDocument): RaterSetView {
  const pairing = document.shown_as ? ` · ${PAIRING[document.shown_as]}` : "";
  const completed = document.date_completed ? ` · ${document.date_completed}` : "";
  return {
    name: document.rater_name,
    detail: `${pairing}${completed}`,
    shortfall: SHORT[document.state],
    closingComment: document.closing_comment,
  };
}
