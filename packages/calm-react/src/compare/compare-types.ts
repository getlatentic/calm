import type { ContentBlock } from "../blocks/lesson-schema";

/** A study-pack section rendered in the comparison/presentation views. */
export type ComparePackStep = {
  blocks: ContentBlock[];
  lesson_objective_id?: null | string;
  personalisation_band?: null | string;
  step_id: string;
  title?: null | string;
};

/** A study-pack manifest, rendered side by side in the comparison view. */
export type ComparePackManifest = {
  artefact_id: string;
  grade?: null | string;
  steps: ComparePackStep[];
  subject?: null | string;
  subtopic?: null | string;
  topic?: null | string;
};
