/** One teacher-facing MCQ diagnostic item (with the answer key + tagged distractors). */
export type DiagnosticItem = {
  item_id: string;
  lesson_objective_id: string;
  stem: string;
  options: Record<string, string>;
  correct_option: string;
  distractor_misconceptions: Record<string, string>;
  difficulty: string;
};

/** One of the lesson plan's objectives, as a question names it. */
export type PlanObjective = {
  lesson_objective_id: string;
  objective_text: string;
  objective_order?: number | null;
};
