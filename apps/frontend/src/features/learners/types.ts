import type { Page } from "@/shared/api/page";

export type SubjectOfferingCatalog = {
  core_compulsory_subjects: string[];
  curriculum?: null | string;
  fields_of_study: Record<string, string[]>;
  subject_slots: {
    compulsory_subjects: number;
    field_core_subjects: number;
    notes?: string[];
    total_subjects: number;
    trade_subjects: number;
  };
  trade_subjects: string[];
};

export type LearnerProfile = {
  class_id?: null | string;
  class_name?: null | string;
  code?: string;
  field_core_subjects?: null | string[];
  field_of_study?: null | string;
  full_name: string;
  grade: string;
  language_level?: null | string;
  pace_preference?: null | string;
  /** The student ID the learner signs in with; null for a learner with no sign-in. */
  sign_in_id?: null | string;
  student_id: string;
  time_budget_minutes?: null | number;
  track: string;
  trade_subject?: null | string;
};

export type ClassResponse = {
  grade?: string;
  id: string;
  name: string;
};

export type ResearchSchoolOption = {
  id: string;
  name: string;
  school_code: string;
};

export type ResearchWorkspaceOption = {
  academic_year: string;
  class_id: string;
  class_name: string;
  grade_level: string;
  school_id: string;
  subject_name: string;
  teacher_workspace_id: string;
  term: string;
  workspace_name: string;
};

export type ResearchLearnerExperimentContext = {
  class_id?: null | string;
  experiment_code: string;
  experiment_id: string;
  lesson_title?: null | string;
  school_id?: null | string;
  teacher_workspace_id?: null | string;
};

export type LearnerFormState = {
  class_id: string;
  code: string;
  field_core_subjects: string[];
  field_of_study: string;
  full_name: string;
  grade: string;
  language_level: string;
  pace_preference: string;
  student_id: string;
  time_budget_minutes: string;
  track: string;
  trade_subject: string;
};

/** How a teacher's class test places a learner: by their weakest objective. */
export type ClassBand = "extend" | "reinforce" | "remediate";

export type ClassLearner = {
  full_name: string;
  last_test: null | {
    band: ClassBand;
    /** Null when the test was recorded without counts. */
    correct: null | number;
    lesson_title: string;
    out_of: null | number;
    taken_at: string;
  };
  notes_approved: number;
  /** The learner's personalised notes waiting for the teacher, and those already approved. */
  notes_to_review: number;
  /** Their newest class tests, oldest first. */
  recent: TestScore[];
  student_id: string;
  /** In their latest test, the objective they most need help with; null when all are strengths. */
  weakest_objective: null | string;
};

export type ClassLearnersResponse = { learners: ClassLearner[] };

/** One page of a class, with the notes waiting across the whole class. */
/** One page of a class: how many the class holds, and the notes waiting across it. */
export type TestScore = { band: ClassBand; correct: null | number; out_of: null | number };

/** Where a learner stands on the list: their latest test's band, or not tested yet. */
export type Standing = "untested" | ClassBand;

export type ClassLearnerPage = Page<ClassLearner> & {
  /** How many of the whole class stand in each band. */
  band_counts: Record<Standing, number>;
  class_size: number;
  notes_to_review: number;
};

export type LearnerTest = {
  band: ClassBand;
  correct: null | number;
  /** Who entered the results when the learner did not answer themselves. */
  entered_by?: null | string;
  lesson_period_id: string;
  lesson_title: string;
  out_of: null | number;
  taken_at: string;
};

export type LearnerObjectiveResult = {
  band: ClassBand;
  correct: null | number;
  lesson_period_id: string;
  lesson_title: string;
  objective_text: string;
  out_of: null | number;
};

/** One learner's class tests for a class's subject, and how they did on each objective. */
export type LearnerResults = {
  full_name: string;
  /** Every lesson with a plan: those with a test newest first, then the rest as taught. */
  lessons: LearnerLesson[];
  /** Weakest first. */
  objectives: LearnerObjectiveResult[];
  student_id: string;
  /** Newest first. */
  tests: LearnerTest[];
};

export type RevisionNoteStatus = "approved" | "not_made" | "to_review" | "waiting_for_test";

export type LearnerLesson = {
  band: ClassBand | null;
  correct: null | number;
  lesson_period_id: string;
  lesson_title: string;
  out_of: null | number;
  revision_note: RevisionNoteStatus;
  revision_note_id: null | string;
};
