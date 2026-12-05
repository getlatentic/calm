import { H2CandidateDrafts, H2SectionDraft } from "../services/h2Rating";
import { EvaluationBlindedCandidate, EvaluationH2SectionContext } from "../types";

export const COMPLETE_DRAFT: H2SectionDraft = {
  learner_state_suitability: 4,
  scaffolding_appropriateness: 4,
  challenge_calibration: 4,
  misconception_support: "na",
  objective_preservation: 4,
};

export const PARTIAL_DRAFT: H2SectionDraft = { learner_state_suitability: 2 };

export const candidate = (label: string, displayOrder: number): EvaluationBlindedCandidate => ({
  candidate_id: `CAND-${label}`,
  label: `Candidate ${label}`,
  display_order: displayOrder,
  pack: { manifest: { steps: [] } },
});

export const section = (
  id: string,
  extra: Partial<EvaluationH2SectionContext> = {}
): EvaluationH2SectionContext => ({
  section_id: id,
  step_id: id,
  lesson_objective_id: "lop01",
  candidate_steps: {},
  ...extra,
});

/** Drafts for candidates c0 and c1: one draft per section key, per candidate. */
export const drafts = (c0: Record<string, H2SectionDraft>, c1: Record<string, H2SectionDraft>) =>
  ({ c0, c1 }) satisfies H2CandidateDrafts;
