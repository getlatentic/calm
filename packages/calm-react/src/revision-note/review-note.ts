import { ContentBlock } from "../blocks/lesson-schema";

/** One learner-facing section of a revision note (a manifest step). */
export type ReviewNoteSection = {
  blocks: ContentBlock[];
  personalisation_band?: null | string;
  step_id: string;
  title?: null | string;
};
