/** One rater currently sitting in an assignment slot. */
export type AssignedRater = {
  assignment_id: string;
  display_name: string;
  is_adjudicator: boolean;
  rater_id: string;
};

/** The single H1 slot — one lesson, up to ``capacity`` raters. */
export type H1AssignmentSlot = {
  capacity: number;
  lesson_period_id: string;
  lesson_title: null | string;
  raters: AssignedRater[];
};

/** One H2 slot — a focal learner's P0+P1 pair, up to ``capacity`` raters. */
export type H2AssignmentSlot = {
  capacity: number;
  focal_case_id: string;
  focal_case_type: string;
  raters: AssignedRater[];
  student_full_name: null | string;
  student_id: string;
};

/** One audit slot — 2 raters + 1 optional adjudicator. */
export type AuditAssignmentSlot = {
  adjudicator_capacity: number;
  adjudicators: AssignedRater[];
  audit_item_id: string;
  capacity: number;
  raters: AssignedRater[];
};

/** The consolidated view: every assignment slot for one experiment. */
export type ExperimentAssignments = {
  audit: AuditAssignmentSlot[];
  experiment_id: string;
  h1: H1AssignmentSlot | null;
  h2: H2AssignmentSlot[];
};

/** A rater profile as it appears in the admin picker dropdown. */
export type RaterOption = {
  display_name: string;
  rater_id: string;
};

/** RESEARCHER-ONLY: one candidate-label -> condition fact for one rater's view. */
export type BlindingKeyRow = {
  candidate_label: string;
  condition_code: string;
  evaluation_packet_id: string;
  group: string;
  hypothesis: string;
  packet_code: string;
  rater_id: string;
  rater_name: string;
};
