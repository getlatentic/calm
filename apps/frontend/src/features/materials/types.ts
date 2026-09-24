/** One kind of material and its current stored specification (α, β, γ, F, R, D). */
export type MaterialSpecification = {
  kind: string;
  /** The stored revision of this kind's specification that is current. */
  revision: number;
  material: string;
  audience: string;
  levels: ("class_level" | "learner_level")[];
  structure: string[];
  requirements: string[];
  adaptable: string[];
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

export type LessonNoteDraft = {
  artefact_id: string;
  artefact_type: "lesson_note_draft";
  plan_version_id: string;
  manifest: LessonNoteDraftManifest;
  review_status: "pending" | "approved" | "rejected" | null;
  reviewed_at?: string | null;
  created_at?: string | null;
  version: number;
};
