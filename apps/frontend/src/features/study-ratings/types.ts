/** Part 1: a rater's 1–5 on one criterion for one of the note's objectives. */
export type CriterionScore = {
  rater: string;
  packet: string;
  objective_index: number;
  lesson_objective_id: string;
  criterion_id: string;
  score: number;
  comment: string | null;
};

/** Part 2: a rater's choice between this note and the learner's other one. */
export type ComparativeJudgement = {
  rater: string;
  packet: string;
  shown_as: "A" | "B";
  other_note_id: string;
  objective_index: number;
  criterion_id: string;
  choice: string;
  favoured_condition: string | null;
  comment: string | null;
};

export type StudyRatings = { scores: CriterionScore[]; judgements: ComparativeJudgement[] };

/** How much the study's raters recorded about one lesson's revision notes. */
export type StudyRatingsTally = {
  plan_version_id: string;
  scores: number;
  judgements: number;
  raters: number;
};
