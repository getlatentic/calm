import { ContentBlock } from "@/shared/types/lesson-schema";

export type EvaluationHypothesis = "H1" | "H2";

export type RaterSession = {
  rater_id: string;
  display_name: string;
};

export type EvaluationRubricCriterion = {
  criterion_id: string;
  label: string;
  description: string;
  scale_min: number;
  scale_max: number;
};

export type EvaluationNoteFields = {
  strengths?: string;
  concerns?: string;
  recommendation?: string;
};

export type EvaluationH2StoredSectionScore = {
  learner_state_suitability: number;
  scaffolding_appropriateness: number;
  challenge_calibration: number;
  misconception_support?: number | null;
  objective_preservation: number;
  section_score: number;
};

export type EvaluationRating = {
  rating_id: string;
  evaluation_packet_id: string;
  rater_id: string;
  hypothesis: EvaluationHypothesis;
  overall_score: number;
  rubric_scores: Record<string, number | null>;
  section_scores?: Record<string, EvaluationH2StoredSectionScore> | null;
  diagnostic_scores?: Record<string, number | null> | null;
  notes?: Record<string, unknown> | null;
  created_at?: string | null;
  updated_at?: string | null;
  submitted_at?: string | null;
};

export type EvaluationPacketQueueItem = {
  evaluation_packet_id: string;
  packet_code: string;
  hypothesis: EvaluationHypothesis;
  status: string;
  created_at?: string | null;
  rating?: EvaluationRating | null;
};

export type EvaluationObjective = {
  lesson_objective_id: string;
  objective_text?: string | null;
};

export type EvaluationReferenceSheet = {
  subject?: string | null;
  grade?: string | null;
  term?: string | null;
  week?: number | null;
  topic?: string | null;
  subtopic?: string | null;
  theme?: string | null;
  curriculum_objectives: string[];
  instructional_materials: string[];
  // Textbook references are not shown to H1/H2 raters — they live in the
  // separate source-grounding audit.
};

export type EvaluationReviewPackStep = {
  step_id: string;
  step_kind?: string | null;
  instructional_type?: string | null;
  type?: string | null;
  title?: string | null;
  estimated_minutes?: number | null;
  blocks?: ContentBlock[];
  status?: string | null;
};

export type EvaluationReviewPackManifest = {
  scope?: string;
  subject?: string | null;
  track?: string | null;
  grade?: string | null;
  term?: string | null;
  week?: number | null;
  topic?: string | null;
  subtopic?: string | null;
  theme?: string | null;
  curriculum_objectives?: Record<string, unknown>[];
  lesson_plan_objectives?: Record<string, unknown>[];
  misconceptions?: string[];
  steps: EvaluationReviewPackStep[];
  instructional_materials?: string[];
  references?: string[];
};

export type EvaluationReviewPack = {
  scope: string;
  manifest: EvaluationReviewPackManifest;
};

export type EvaluationLearnerStateCard = {
  focal_case_type: string;
  curriculum_profile?: Record<string, unknown> | null;
  preferences?: Record<string, unknown> | null;
  mastered_sections: Array<Record<string, unknown>>;
  selection_metadata?: Record<string, unknown> | null;
};

export type EvaluationH2SectionContext = {
  section_id: string;
  step_id: string;
  title?: string | null;
  step_kind?: string | null;
  instructional_type?: string | null;
  lesson_objective_id: string;
  objective_text?: string | null;
  base_step: EvaluationReviewPackStep;
  candidate_step: EvaluationReviewPackStep;
};

export type H1PacketDetail = {
  evaluation_packet_id: string;
  packet_code: string;
  hypothesis: "H1";
  status: string;
  lesson_title?: string | null;
  lesson_subtitle?: string | null;
  objectives: EvaluationObjective[];
  reference_sheet: EvaluationReferenceSheet;
  candidate_pack: EvaluationReviewPack;
  rubric: EvaluationRubricCriterion[];
  existing_rating?: EvaluationRating | null;
};

export type H2PacketDetail = {
  evaluation_packet_id: string;
  packet_code: string;
  hypothesis: "H2";
  status: string;
  lesson_title?: string | null;
  lesson_subtitle?: string | null;
  objectives: EvaluationObjective[];
  base_pack: EvaluationReviewPack;
  focal_learner: EvaluationLearnerStateCard;
  candidate_pack: EvaluationReviewPack;
  sections: EvaluationH2SectionContext[];
  rubric: EvaluationRubricCriterion[];
  existing_rating?: EvaluationRating | null;
};

export type EvaluationPacketDetail = H1PacketDetail | H2PacketDetail;

export type H1RatingSaveRequest = {
  rubric_scores: Record<string, number>;
  notes?: EvaluationNoteFields | null;
};

export type H2SectionRatingSaveRequest = {
  section_id: string;
  learner_state_suitability: number;
  scaffolding_appropriateness: number;
  challenge_calibration: number;
  misconception_support?: number | null;
  objective_preservation: number;
};

export type H2RatingSaveRequest = {
  section_scores: H2SectionRatingSaveRequest[];
  notes?: EvaluationNoteFields | null;
};

export type EvaluationRatingSaveRequest = H1RatingSaveRequest | H2RatingSaveRequest;
