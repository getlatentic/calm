import {
  candidateFormKey,
  H2CandidateDrafts,
  H2RubricFormValues,
  H2SectionDraft,
  mergeDraft,
  sectionFormKey,
} from "../services/h2Rating";
import {
  H2CandidateScoresSaveRequest,
  H2PacketDetail,
  H2SectionRatingSaveRequest,
} from "../types";
import { draftOf, H2Candidate, H2Section } from "./h2Progress";
import { noteText } from "./noteText";

/**
 * The form's watch carries only the dimensions touched on the mounted step, so
 * the live draft folds it over the draft accumulated for that section.
 */
export const liveDraft = (
  accumulated: H2CandidateDrafts,
  watched: H2CandidateDrafts | undefined,
  candidateKey: string,
  sectionKey: string
): H2SectionDraft =>
  mergeDraft(draftOf(accumulated, candidateKey, sectionKey), draftOf(watched, candidateKey, sectionKey));

/** The accumulated drafts with one section replaced by its live values. */
export const withLiveSection = (
  accumulated: H2CandidateDrafts,
  watched: H2CandidateDrafts | undefined,
  candidates: H2Candidate[],
  sectionKey: string
): H2CandidateDrafts => {
  const replaced = candidates.map((candidate) => {
    const candidateKey = candidateFormKey(candidate.display_order);
    const sections = {
      ...accumulated[candidateKey],
      [sectionKey]: liveDraft(accumulated, watched, candidateKey, sectionKey),
    };
    return [candidateKey, sections] as const;
  });
  return { ...accumulated, ...Object.fromEntries(replaced) };
};

const toSectionRow = (sectionId: string, draft: H2SectionDraft): H2SectionRatingSaveRequest => ({
  section_id: sectionId,
  learner_state_suitability: Number(draft.learner_state_suitability),
  scaffolding_appropriateness: Number(draft.scaffolding_appropriateness),
  challenge_calibration: Number(draft.challenge_calibration),
  misconception_support:
    draft.misconception_support === "na" ? null : Number(draft.misconception_support),
  objective_preservation: Number(draft.objective_preservation),
});

export const toScorePayload = (
  sections: H2Section[],
  candidates: H2Candidate[],
  drafts: H2CandidateDrafts
): H2CandidateScoresSaveRequest[] =>
  candidates.map((candidate) => ({
    candidate_id: candidate.candidate_id,
    section_scores: sections.map((section, index) =>
      toSectionRow(section.section_id, drafts[candidateFormKey(candidate.display_order)][sectionFormKey(index)])
    ),
  }));

export const h2FormDefaults = (
  detail: H2PacketDetail,
  seed: H2CandidateDrafts
): H2RubricFormValues => {
  const notes = detail.existing_rating?.notes;
  return {
    candidate_scores: seed,
    notes: {
      strengths: noteText(notes?.strengths),
      concerns: noteText(notes?.concerns),
      recommendation: noteText(notes?.recommendation),
    },
  };
};
