export type SignalLevel = "low" | "medium" | "high";

export type ExitAssessmentItem = {
  item_id: string | null;
  type: string | null;
  question: string | null;
};

export type ExitAssessmentObjective = {
  lesson_objective_id: string;
  objective_text: string | null;
  items: ExitAssessmentItem[];
};

export type ExitAssessmentQuestions = {
  plan_version_id: string;
  subject?: string | null;
  topic?: string | null;
  subtopic?: string | null;
  objectives: ExitAssessmentObjective[];
};

export type ExitAssessmentItemResponse = {
  lesson_objective_id: string;
  item_id?: string | null;
  is_correct: boolean;
  misconception_code?: string | null;
};

export type ExitAssessmentObjectiveSurvey = {
  lesson_objective_id: string;
  confidence?: SignalLevel | null;
  perceived_difficulty?: SignalLevel | null;
};

export type ExitAssessmentSubmitRequest = {
  student_id: string;
  plan_version_id: string;
  item_responses: ExitAssessmentItemResponse[];
  survey: ExitAssessmentObjectiveSurvey[];
};

export type ExitAssessmentSubmitResponse = {
  diagnostic_id: string;
  student_id: string;
  plan_version_id: string;
};

export type LessonVersionSummary = {
  plan_id: string;
  version_id: string;
  session_id: string;
  subject: string;
  track: string;
  grade: string;
  term?: string | null;
  week?: number | null;
};

export type CreatedPlan = { artefact_plan_id: string };
export type CreatedBuildJob = {
  artefact_build_job_id: string;
  status: string;
  artefact_id?: string | null;
};
