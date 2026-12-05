import type { Page } from "@/shared/api/page";

/** Researcher-facing school record. */
export type ResearchSchool = {
  class_count: number;
  created_at?: null | string;
  current_term?: null | string;
  default_academic_year?: null | string;
  id: string;
  name: string;
  school_code: string;
  workspace_count: number;
};

/** URL-backed tabs for selected-school setup. */
export type SchoolSetupTab = "classes" | "details" | "learners";

/** Grade option for setup forms. */
export type GradeLevelOption = {
  id: string;
  name: string;
};

/** Subject option for setup forms. */
export type SubjectOption = {
  code: string;
  id: string;
  name: string;
};

/** Teacher option for setup forms. */
export type TeacherOption = {
  email: string;
  full_name?: null | string;
  id: string;
};

/** Shared setup catalog payload. */
export type SchoolSetupCatalog = {
  academic_years: string[];
  grade_levels: GradeLevelOption[];
  subjects: SubjectOption[];
  suggested_terms: string[];
  teachers: TeacherOption[];
};

/** Researcher-facing workspace setup record. */
export type SchoolSetupWorkspace = {
  academic_year: string;
  class_id: string;
  class_name: string;
  created_at?: null | string;
  grade_level: string;
  is_primary: boolean;
  school_code: string;
  school_id: string;
  school_name: string;
  subject_code: string;
  subject_name: string;
  teacher_id: string;
  teacher_name?: null | string;
  term: string;
  term_class_subject_id: string;
  workspace_id: string;
  workspace_name: string;
};

/** Class record returned by the school API. */
export type SchoolClass = {
  grade?: null | string;
  id: string;
  name: string;
  school_code?: null | string;
  school_id?: null | string;
  school_name?: null | string;
};

/** Creating or renaming a school takes only its name; the server makes and keeps its code. */
export type SchoolDetails = { name: string };

/** Workspace creation payload. */
export type CreateSchoolWorkspaceRequest = {
  academic_year: string;
  class_name: string;
  grade_level_name: string;
  is_primary?: boolean;
  school_id: string;
  subject_code: string;
  teacher_id: string;
  term: string;
};

/** Basic learner creation payload used during onboarding. */
export type CreateResearchLearnerRequest = {
  class_id: string;
  code: string;
  full_name: string;
  grade: string;
  track: string;
};

/** Lightweight learner row used in the researcher setup learner tab. */
export type ResearchLearner = {
  class_id?: null | string;
  class_name?: null | string;
  code?: null | string;
  created_at?: null | string;
  full_name: string;
  grade: string;
  student_id: string;
  track: string;
};

/** Paginated learner response used by the researcher setup learner tab. */
export type ResearchLearnerList = Page<ResearchLearner>;

/** Normalizes the active selected-school tab from the URL query string. */
export const resolveSchoolSetupTab = (value: null | string | undefined): SchoolSetupTab => {
  if (value === "classes" || value === "learners") {
    return value;
  }
  return "details";
};
