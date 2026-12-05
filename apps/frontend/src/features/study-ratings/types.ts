/** Part 1: a rater's 1–5 on one criterion for one of the note's objectives. */
export type CriterionScore = {
  comment: null | string;
  criterion_id: string;
  lesson_objective_id: string;
  objective_index: number;
  /** The objective as the lesson plan words it, which the scoring page named. */
  objective_text: null | string;
  packet: string;
  rater: string;
  score: number;
};

/** Part 2: a rater's choice between this note and the learner's other one. */
export type ComparativeJudgement = {
  choice: string;
  comment: null | string;
  criterion_id: string;
  favoured_condition: null | string;
  lesson_objective_id: null | string;
  /** The objective's number among those the set compared, not in the lesson. */
  objective_index: number;
  objective_text: null | string;
  other_note_id: string;
  packet: string;
  rater: string;
  shown_as: "A" | "B";
};

/** A returned rating document that rated the note: when, and the rater's closing comment. */
export type RatingDocument = {
  closing_comment: null | string;
  date_completed: null | string;
  marks: number;
  packet: string;
  rater: string;
  /** The rater's profile, e.g. "Study rater 2". */
  rater_name: string;
  rows_unanswered: number;
  shown_as: "A" | "B" | null;
  /** How much of the set came back answered. */
  state: "complete" | "partial" | "untouched";
};

/** One rating document a study rater returned for a lesson, and the note or learner it rated. */
export type RatedSet = {
  condition: null | string;
  /** As the rater wrote it on the document. */
  date_completed: null | string;
  /** Where the set sat in the rater's pile, from 1. */
  delivery_order: number;
  draw: null | number;
  learner_id: null | string;
  /** The note the set rated, or in Part 2 the note shown as A. */
  note_id: string;
  /** The learner's other note, shown as B, for Part 2. */
  other_note_id: null | string;
  packet: string;
  /** 1 scored one class note; 2 compared one learner's two notes. */
  part: 1 | 2;
  rater: string;
  rater_name: string;
  state: "complete" | "partial" | "untouched";
};

/** Who rated a lesson in the study, and which lessons the study's Part 2 compared. */
export type RaterSchedule = {
  compared_lessons: { experiment_code: string; experiment_id: string; }[];
  sets: RatedSet[];
};

export type StudyRatings = {
  documents: RatingDocument[];
  judgements: ComparativeJudgement[];
  scores: CriterionScore[];
};

/** How much the study's raters recorded about one lesson's revision notes. */
export type StudyRatingsTally = {
  judgements: number;
  plan_version_id: string;
  raters: number;
  scores: number;
};

/** One criterion as the raters read it. */
export type InstrumentCriterion = {
  better: string;
  /** What scores 1 to 5 mean. */
  descriptors: string[];
  id: string;
  name: string;
  notes: string[];
  question: string;
};

/** The study's rating instrument, worded as on the rating documents. */
export type StudyInstrument = {
  comparison: string[];
  part_1: InstrumentCriterion[];
  part_2: InstrumentCriterion[];
  scale: [number, string][];
};

/** Part 1: one criterion's scores for one condition's notes, described. */
export type ConditionMean = {
  both_favourable: number;
  condition: string;
  criterion_id: string;
  /** Cells two raters scored, and those both scored 4 or 5. */
  double_rated: number;
  mean: number;
  n: number;
  /** How many scores were 1, 2, 3, 4 and 5. */
  score_counts: number[];
};

/** Part 2: how often one criterion's comparison came out one way in a lesson. */
export type ChoiceCount = {
  count: number;
  criterion_id: string;
  favoured: "neither" | "P0" | "P1";
  strength: "clearly" | "slightly" | null;
};

/** A lesson's study ratings described: every rater, draw and objective pooled. */
export type LessonResults = { part_1: ConditionMean[]; part_2: ChoiceCount[] };

/** One lesson objective's mean score for one condition: a single data point of the study. */
export type ObjectiveMean = {
  condition: string;
  lesson: string;
  mean: number;
  n: number;
  objective_id: string;
  objective_text: null | string;
};

/** A study's ratings across its lessons, described, with each objective as a data point. */
export type StudyWideResults = LessonResults & { objectives: ObjectiveMean[] };
