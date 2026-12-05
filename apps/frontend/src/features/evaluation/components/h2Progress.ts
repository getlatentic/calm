import {
  candidateFormKey,
  H2CandidateDrafts,
  H2SectionDraft,
  isSectionComplete,
  isSectionStarted,
  sectionFormKey,
} from "../services/h2Rating";
import { H2PacketDetail } from "../types";

export const H2_BLOCKED_MESSAGE = "Finish every candidate's section scores before saving";

export type H2Candidate = H2PacketDetail["candidates"][number];
export type H2Section = H2PacketDetail["sections"][number];

export type H2Step = { index: number; kind: "section"; section: H2Section } | { kind: "final" };

export const orderedCandidates = (detail: H2PacketDetail): H2Candidate[] =>
  [...detail.candidates].sort((a, b) => a.display_order - b.display_order);

/** One candidate's draft of one section; none when that candidate or section has not been scored. */
export const draftOf = (
  drafts: H2CandidateDrafts | undefined,
  candidateKey: string,
  sectionKey: string
): H2SectionDraft | undefined => {
  const sparse: Partial<Record<string, Partial<Record<string, H2SectionDraft>>>> | undefined = drafts;
  return sparse?.[candidateKey]?.[sectionKey];
};

/** A section is finished only once every candidate's strip is fully scored. */
export const isSectionAllRated = (
  candidates: H2Candidate[],
  drafts: H2CandidateDrafts,
  sectionKey: string
): boolean =>
  candidates.every((candidate) =>
    isSectionComplete(draftOf(drafts, candidateFormKey(candidate.display_order), sectionKey))
  );

/** The rater resumes at the first section that is not fully rated, else at the first. */
export const firstUnratedIndex = (
  sections: H2Section[],
  candidates: H2Candidate[],
  drafts: H2CandidateDrafts
): number => {
  const index = sections.findIndex(
    (_section, position) => !isSectionAllRated(candidates, drafts, sectionFormKey(position))
  );
  return index >= 0 ? index : 0;
};

/** Sections the rater has already started show their scoring controls straight away. */
export const initiallyRevealed = (
  sections: H2Section[],
  candidates: H2Candidate[],
  drafts: H2CandidateDrafts
): Partial<Record<string, boolean>> =>
  Object.fromEntries(
    sections.map((section, index) => [
      section.section_id,
      candidates.some((candidate) =>
        isSectionStarted(draftOf(drafts, candidateFormKey(candidate.display_order), sectionFormKey(index)))
      ),
    ])
  );

/** Steps are the sections in order, then one final step to review and save. */
export const stepAt = (sections: H2Section[], index: number): H2Step => {
  const section = sections.at(index);
  return section ? { kind: "section", index, section } : { kind: "final" };
};

export const nextStepIndex = (index: number, sectionCount: number): number =>
  Math.min(sectionCount, index + 1);

export const previousStepIndex = (index: number): number => Math.max(0, index - 1);

export const nextStepLabel = (index: number, sectionCount: number): string =>
  index === sectionCount - 1 ? "Finalize rating" : "Next section";

export const completion = (
  sections: H2Section[],
  candidates: H2Candidate[],
  drafts: H2CandidateDrafts
) => {
  const missing = sections.filter(
    (_section, index) => !isSectionAllRated(candidates, drafts, sectionFormKey(index))
  );
  return {
    ratedCount: sections.length - missing.length,
    missing,
    isComplete: missing.length === 0,
  };
};

export const sectionRowTitle = (section: H2Section, index: number): string =>
  section.title ?? `Section ${index + 1}`;

export const missingSectionNames = (missing: H2Section[]): string =>
  missing
    .map((section) => section.title ?? section.objective_text ?? section.section_id)
    .join(", ");
