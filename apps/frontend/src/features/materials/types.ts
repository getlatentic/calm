/** A material type, as the API names it. */
export type MaterialTypeSlug = "revision-pack" | "class-test" | "lesson-note-draft";

export type Level = "class" | "learner";

/** One revision of a type's spec: what a material of the type is and must do. */
export type Spec = {
  revision: number;
  material: string;
  audience: string;
  levels: Level[];
  structure: string[];
  requirements: string[];
  adaptable: string[];
};

export type MaterialTypeInfo = { type: MaterialTypeSlug; spec: Spec };

export type ReviewStatus = "pending" | "approved" | "rejected";

export type MaterialSummary = {
  id: string;
  type: MaterialTypeSlug;
  level: Level;
  plan_version_id: string;
  student_id: string | null;
  /** Echoed back on approval; an approval of an older version is refused. */
  version: number;
  review_status: ReviewStatus;
  created_at: string | null;
  /** The spec revision and pipeline version it was generated with, where recorded. */
  provenance: { specification?: { kind: string; revision: number }; pipeline?: string };
};

export type Material = MaterialSummary & { content: Record<string, unknown> };

export type Revision = {
  turn_number: number;
  feedback: string;
  summary: string | null;
  created_at: string;
};

export type Approval = {
  id: string;
  approved_version: number;
  approved_by: string | null;
  approved_at: string;
};

export type WorkedExample = { problem: string; solution: string };
export type ClassQuestion = { question: string; expected_answer: string };

export type NoteStep = {
  step_id: string;
  lesson_objective_id?: string | null;
  objective_text: string;
  title: string;
  teaching_points: string[];
  worked_examples: WorkedExample[];
  class_questions: ClassQuestion[];
  board_summary: string;
};

export type LessonNoteDraftManifest = {
  artefact_type: "lesson_note_draft";
  plan_version_id: string;
  lesson_title: string;
  subject: string;
  grade: string;
  topic: string;
  steps: NoteStep[];
};
