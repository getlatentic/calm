import { ContentBlock } from "@calm/react";

/** One learner-facing section of a personalised study pack. */
type PackStep = {
  blocks: ContentBlock[];
  estimated_minutes?: null | number;
  lesson_objective_id?: null | string;
  personalisation_band?: null | string;
  step_id: string;
  title?: null | string;
  type?: null | string;
};

/** The rendered study-pack manifest (a PostClassReviewPack). */
export type PackManifest = {
  artefact_id: string;
  grade?: null | string;
  plan_version_id: string;
  steps: PackStep[];
  student_id?: null | string;
  subject?: null | string;
  subtopic?: null | string;
  term?: null | string;
  topic?: null | string;
  week?: null | number;
};

/** A per-student pack artefact with its review state and rendered manifest. */
export type PackArtefact = {
  artefact_id: string;
  created_at?: null | string;
  learner_id?: null | string;
  learner_name?: null | string;
  manifest: PackManifest;
  plan_version_id: string;
  review_status?: null | string;
  reviewed_at?: null | string;
  // Optimistic-concurrency token echoed back on approve; a stale value yields a 409.
  version?: null | number;
};

/** A student who submitted a lesson's exit assessment but has no pack yet. */
export type MissingPackStudent = {
  full_name: string;
  student_id: string;
};

/** One student's current generation attempt for a lesson (the teacher's generation queue). */
export type StudentPackGenerationStatusRow = {
  attempt_number: number;
  error_category?: null | string;
  full_name: string;
  produced_artefact_id?: null | string;
  /** `failed`, `queued`, `running` or `succeeded`; the server may add others. */
  status: string;
  student_id: string;
  updated_at?: null | string;
};
