import type { ContentBlock } from "../blocks/lesson-schema";

/** A study-pack section rendered in the comparison/presentation views. */
export type ComparePackStep = {
  step_id: string;
  title?: string | null;
  lesson_objective_id?: string | null;
  personalisation_band?: string | null;
  blocks: ContentBlock[];
};

/** A study-pack manifest, rendered side by side in the comparison view. */
export type ComparePackManifest = {
  artefact_id: string;
  subject?: string | null;
  grade?: string | null;
  topic?: string | null;
  subtopic?: string | null;
  steps: ComparePackStep[];
};
