export type ClassworkQuestion = {
  answer: null | string;
  /** Where the answer came from: the teacher's correction, or derived by the researcher. */
  answer_source: null | string;
  lesson_objective_id: string;
  n: number;
  text: string;
};

export type ClassworkAnswer = {
  mark: "correct" | "incorrect" | "unmarked" | string;
  misconception_code: null | string;
  misconception_why: null | string;
  n: number;
  /** The transcriber could not read the teacher's mark with certainty. */
  uncertain: boolean;
  working: string;
};

/** A lesson's classwork questions, and one learner's marked script if they sat it. */
export type LearnerClasswork = {
  questions: ClassworkQuestion[];
  script: null | { answers: ClassworkAnswer[]; capture_complete: boolean; teacher_total: string; };
};
