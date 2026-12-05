/** One teacher-facing MCQ diagnostic item (with the answer key + tagged distractors). */
export type DiagnosticItem = {
  correct_option: string;
  difficulty: string;
  distractor_misconceptions?: Record<string, string>;
  item_id: string;
  lesson_objective_id: string;
  options: Record<string, string>;
  stem: string;
};

/** One of the lesson plan's objectives, as a question names it. */
export type PlanObjective = {
  lesson_objective_id: string;
  objective_order?: null | number;
  objective_text: string;
};
