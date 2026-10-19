import { ContentItem, ReviewRecord } from "./types";

const CHECK_LABELS: Record<string, string> = {
  objective_coverage: "Every objective has a section",
  scope_compliance: "No section for an objective outside the lesson",
  source_refs_present: "Every section cites a source",
  source_refs_valid: "Every citation names a passage the section was given",
  objective_preservation: "No objective dropped from the class note",
  no_added_objectives: "No objective added to the class note",
  practice_is_checkable: "Every section has practice, each with an answer",
  explanation_present: "Every section explains the idea in full",
  adaptation_limits:
    "The class note's title and drawings kept, and only what may adapt changed",
  misconception_repair:
    "A misconception repaired where the learner's state names one",
  content_grounding: "No claim outside the passages (a model's reading)",
  internal_consistency: "No contradiction inside a section (a model's reading)",
  learner_facing_register: "Written for the learner (a model's reading)",
};

/** A check as a teacher reads it; a check this app does not know is shown by its own name. */
export function checkLabel(check: string): string {
  return CHECK_LABELS[check] ?? check.replaceAll("_", " ");
}

/**
 * The spec revision the note was written to: its generator's own when it has one, since a
 * plugin's spec is stored under the plugin, and the type's when the pipeline wrote it.
 */
export function specRevisionOf(item: ContentItem): number | undefined {
  return (
    item.provenance.generator?.spec_revision ??
    item.provenance.specification?.revision
  );
}

export type SectionCitations = {
  title: string;
  refs: string[];
};

type StoredStep = {
  title?: string | null;
  blocks?: { source_refs?: string[] }[];
};

/** The passages each section of a stored note cites, each reference once, in the order used. */
export function sectionCitations(item: ContentItem): SectionCitations[] {
  const steps = (item.content as { steps?: StoredStep[] }).steps ?? [];
  return steps
    .map((step, index) => ({
      title: step.title?.trim() || `Section ${index + 1}`,
      refs: [
        ...new Set(
          (step.blocks ?? []).flatMap((block) => block.source_refs ?? []),
        ),
      ],
    }))
    .filter((section) => section.refs.length > 0);
}

/** The recorded passage for a reference, when the record holds it. */
export function passageFor(record: ReviewRecord, ref: string) {
  return record.passages.find((passage) => passage.source_ref === ref);
}
