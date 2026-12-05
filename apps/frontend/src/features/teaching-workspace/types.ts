export type TeachingWorkspace = {
  class_id?: null | string;
  class_name?: null | string;
  course_id: string;
  created_at?: string;
  grade_level: string;
  id: string;
  is_primary: boolean;
  name: string;
  school_id?: null | string;
  school_name?: null | string;
  settings?: Record<string, unknown>;
  subject_code?: string;
  subject_name: string;
  teacher_id: string;
  term?: string;
  term_class_subject_id: string;
};
