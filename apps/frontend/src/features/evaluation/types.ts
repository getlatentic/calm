import { ContentBlock } from "@calm/react";

import type { Page } from "@/shared/api/page";

export type EvaluationHypothesis = "H1" | "H2";

export type RaterSession = {
  display_name: string;
  rater_id: string;
};

/** Study identity shown in the rater workspace header (mirrors the print packs). */
export type EvaluationMeta = {
  institution_name: string;
  study_title: string;
  textbook_name: string;
};

export type EvaluationRubricCriterion = {
  criterion_id: string;
  description: string;
  /** Teacher-friendly alias shown to raters; falls back to `label`. */
  display_label?: string;
  label: string;
  scale_max: number;
  scale_min: number;
};

export type EvaluationNoteFields = {
  concerns?: string;
  /** Free-text detail when the "Other" major-issue flag is ticked. */
  major_issue_other?: string;
  /** Protocol §3.4 major-issue flags ticked by the rater (H1 only). */
  major_issues?: string[];
  recommendation?: string;
  strengths?: string;
};

/** A selectable H1 major-issue flag (Protocol §3.4 failure-mode tag). */
export type EvaluationMajorIssueFlag = {
  /** Plain one-line gloss explaining what the flag means. */
  description?: string;
  key: string;
  label: string;
};

export type EvaluationH2StoredSectionScore = {
  challenge_calibration: number;
  learner_state_suitability: number;
  misconception_support?: null | number;
  objective_preservation: number;
  scaffolding_appropriateness: number;
  section_score: number;
};

/**
 * Per-section scores as the BLINDED H2 detail endpoint returns them: keyed by
 * anonymous `candidate_id` (never by pack role) — the backend re-keys the stored
 * rating so the form can prefill without learning which candidate is which.
 */
export type EvaluationH2BlindedSectionScores = Record<string, EvaluationH2StoredSectionScore>;

export type EvaluationRating = {
  created_at?: null | string;
  diagnostic_scores?: null | Record<string, null | number>;
  evaluation_packet_id: string;
  hypothesis: EvaluationHypothesis;
  notes?: null | Record<string, unknown>;
  overall_score: number;
  rater_id: string;
  rating_id: string;
  rubric_scores: Record<string, null | number>;
  section_scores?: null | Record<string, EvaluationH2BlindedSectionScores>;
  submitted_at?: null | string;
  updated_at?: null | string;
};

export type EvaluationPacketQueueItem = {
  /** H1 blinding: the anonymous per-lesson label ("Candidate A…D"); null for H2. */
  candidate_label?: null | string;
  created_at?: null | string;
  evaluation_packet_id: string;
  /** Opaque lesson-group key so H1 rows can render as lesson blocks. */
  group_key?: null | string;
  hypothesis: EvaluationHypothesis;
  packet_code: string;
  rating?: EvaluationRating | null;
  status: string;
};

export type EvaluationObjective = {
  lesson_objective_id: string;
  objective_text?: null | string;
};

export type EvaluationReferenceSheet = {
  curriculum_objectives: string[];
  /** The teacher's previous-knowledge line. */
  entry_behaviour: string[];
  /** The questions the teacher assessed the lesson with. */
  evaluation: string[];
  grade?: null | string;
  instructional_materials: string[];
  /** One line per core step: its objective, her activities in her words, the work set. */
  lesson_sequence: string[];
  subject?: null | string;
  subtopic?: null | string;
  term?: null | string;
  theme?: null | string;
  topic?: null | string;
  week?: null | number;
  // Textbook references are not shown to H1/H2 raters — they live in the
  // separate source-grounding audit.
};

export type EvaluationReviewPackStep = {
  blocks?: ContentBlock[];
  estimated_minutes?: null | number;
  instructional_type?: null | string;
  status?: null | string;
  step_id: string;
  step_kind?: null | string;
  title?: null | string;
  type?: null | string;
};

export type EvaluationReviewPackManifest = {
  curriculum_objectives?: Record<string, unknown>[];
  grade?: null | string;
  instructional_materials?: string[];
  lesson_plan_objectives?: Record<string, unknown>[];
  misconceptions?: string[];
  references?: string[];
  scope?: string;
  steps: EvaluationReviewPackStep[];
  subject?: null | string;
  subtopic?: null | string;
  term?: null | string;
  theme?: null | string;
  topic?: null | string;
  track?: null | string;
  week?: null | number;
};

export type EvaluationReviewPack = {
  manifest: EvaluationReviewPackManifest;
  scope: string;
};

/**
 * Per-objective learner-state row carried by the H2 packet payload.
 *
 * Mirrors the backend's `objective_states_payload` in
 * `apps/backend/src/app/domains/evaluation/application/packet_payloads.py` —
 * one row per lesson objective, with the assigned band, confidence,
 * perceived difficulty, and any recorded misconception.
 */
export type EvaluationObjectiveState = {
  band?: null | string;
  confidence?: null | string;
  evidence_refs?: string[];
  lesson_objective_id: string;
  mastery_score?: null | number;
  misconception_code?: null | string;
  misconception_description?: null | string;
  objective_text?: null | string;
  perceived_difficulty?: null | string;
};

export type EvaluationLearnerStateCard = {
  curriculum_profile?: null | Record<string, unknown>;
  focal_case_type: string;
  mastered_sections: Record<string, unknown>[];
  objective_states?: EvaluationObjectiveState[];
  preferences?: null | Record<string, unknown>;
  selection_metadata?: null | Record<string, unknown>;
};

/**
 * One anonymous rateable candidate in a blinded packet: a stable id, the rater-facing
 * label ("Candidate A/B"), its randomised position, and its pack content. The
 * candidate -> condition (P0/P1) mapping never reaches the client.
 */
export type EvaluationBlindedCandidate = {
  candidate_id: string;
  display_order: number;
  label: string;
  pack: { manifest: EvaluationReviewPackManifest };
};

export type EvaluationH2SectionContext = {
  /**
   * Per-candidate step content keyed by `candidate_id`; null when that candidate
   * has no section for this objective (penalise its lesson-goal score).
   */
  candidate_steps: Record<string, EvaluationReviewPackStep | null>;
  instructional_type?: null | string;
  lesson_objective_id: string;
  objective_text?: null | string;
  section_id: string;
  step_id: string;
  step_kind?: null | string;
  title?: null | string;
};

export type H1PacketDetail = {
  candidate_count?: number;
  /** Blinded position in the lesson block ("Candidate B" of candidate_count). */
  candidate_label?: null | string;
  candidate_pack: EvaluationReviewPack;
  evaluation_packet_id: string;
  existing_rating?: EvaluationRating | null;
  hypothesis: "H1";
  lesson_subtitle?: null | string;
  lesson_title?: null | string;
  major_issue_flags: EvaluationMajorIssueFlag[];
  objectives: EvaluationObjective[];
  packet_code: string;
  /** Shown beside the rubric on every H1 rating surface. */
  rating_guidance?: string[];
  reference_sheet: EvaluationReferenceSheet;
  rubric: EvaluationRubricCriterion[];
  status: string;
};

export type H2PacketDetail = {
  /** Anonymous candidates in randomised per-rater order (Protocol §4 blinding). */
  candidates: EvaluationBlindedCandidate[];
  evaluation_packet_id: string;
  existing_rating?: EvaluationRating | null;
  focal_learner: EvaluationLearnerStateCard;
  hypothesis: "H2";
  lesson_subtitle?: null | string;
  lesson_title?: null | string;
  objectives: EvaluationObjective[];
  packet_code: string;
  rubric: EvaluationRubricCriterion[];
  sections: EvaluationH2SectionContext[];
  status: string;
};

export type EvaluationPacketDetail = H1PacketDetail | H2PacketDetail;

export type H1RatingSaveRequest = {
  notes?: EvaluationNoteFields | null;
  rubric_scores: Record<string, number>;
};

export type H2SectionRatingSaveRequest = {
  challenge_calibration: number;
  learner_state_suitability: number;
  misconception_support?: null | number;
  objective_preservation: number;
  scaffolding_appropriateness: number;
  section_id: string;
};

/** One anonymous candidate's full set of section scores (blinded save path). */
export type H2CandidateScoresSaveRequest = {
  candidate_id: string;
  section_scores: H2SectionRatingSaveRequest[];
};

export type H2RatingSaveRequest = {
  /**
   * Scores keyed by anonymous `candidate_id` — must cover every candidate in the
   * packet (422 `h2_candidate_scores_incomplete` otherwise). The backend
   * de-anonymises to the real conditions server-side.
   */
  candidate_section_scores: H2CandidateScoresSaveRequest[];
  notes?: EvaluationNoteFields | null;
};

export type EvaluationRatingSaveRequest = H1RatingSaveRequest | H2RatingSaveRequest;

// --- Source-grounding audit (C2-C4) ---

/** One queue entry in the source-grounding audit lane. */
export type SourceAuditQueueItem = {
  audit_item_id: string;
  condition_code: string;
  lesson_objective_id?: null | string;
  objective_text?: null | string;
  rated: boolean;
  source_ref?: null | string;
  status: string;
};

/** One audit rater's 0/1/2 scores for an audit item. */
export type SourceAuditRating = {
  faithfulness: number;
  rating_id: string;
  scope_correctness: number;
  source_grounding_score: number;
  source_relevance: number;
  submitted_at?: null | string;
  support_sufficiency: number;
};

/** Full detail for one audit item: the generated excerpt + its cited source. */
export type SourceAuditItemDetail = {
  audit_item_id: string;
  condition_code: string;
  criteria: EvaluationRubricCriterion[];
  existing_rating?: null | SourceAuditRating;
  figure_caption?: null | string;
  /**
   * Cited textbook figure (the cached image URL + its caption) when the cited
   * source record is a VisualBlock — populated alongside `source_excerpt` so
   * the rater can see the figure beside its caption text. NULL when the cited
   * record is text-only; the page falls back to text-only rendering.
   */
  figure_url?: null | string;
  generated_excerpt: string;
  lesson_objective_id?: null | string;
  objective_text?: null | string;
  scope_boundary?: null | string;
  source_excerpt?: null | string;
  source_record_id?: null | string;
  source_ref?: null | string;
};

/** Payload to save a source-grounding audit rating (each criterion 0/1/2). */
export type SourceAuditRatingSaveRequest = {
  faithfulness: number;
  notes?: EvaluationNoteFields | null;
  scope_correctness: number;
  source_relevance: number;
  support_sufficiency: number;
};

/** One line in the rater's queue (Phase H — actor-derived assignments). */
export type MyQueueLine = {
  assignment_id: string;
  hypothesis: string;
  is_adjudicator: boolean;
  scope_id: string;
};

/**
 * The current rater's assignments grouped by hypothesis. Empty arrays for
 *  a rater with no assignments yet, or for a researcher/admin who has no
 *  bound rater profile.
 */
export type MyQueue = {
  audit: MyQueueLine[];
  h1: MyQueueLine[];
  h2: MyQueueLine[];
  rater_id: string;
};

/** What a rater is asked to do, in plain words: never a hypothesis or condition. */
export type WorkKind = "learner_comparison" | "revision_note" | "source_check";

export type WorkItem = { done: boolean; item_id: string; kind: WorkKind; label: string; };

/** One page of a rater's work, how much is still to rate, and the next item to open. */
export type WorkQueuePage = Page<WorkItem> & { next_item: null | WorkItem; to_rate: number; };
