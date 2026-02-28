export type SubjectCatalog = {
  curriculum?: string | null;
  subject_slots: {
    total_subjects: number;
    compulsory_subjects: number;
    field_core_subjects: number;
    trade_subjects: number;
    notes?: string[];
  };
  core_compulsory_subjects: string[];
  fields_of_study: Record<string, string[]>;
  trade_subjects: string[];
};

export type StudentProfile = {
  student_id: string;
  code?: string;
  full_name: string;
  grade: string;
  track: string;
  class_id?: string | null;
  class_name?: string | null;
  field_of_study?: string | null;
  trade_subject?: string | null;
  field_core_subjects?: string[] | null;
  language_level?: string | null;
  pace_preference?: string | null;
  time_budget_minutes?: number | null;
};

export type ClassResponse = {
  id: string;
  name: string;
  grade?: string;
};

export type PaginatedStudentResponse = {
  data: StudentProfile[];
  total: number;
  page: number;
  page_size: number;
};

export type StudentFormState = {
  student_id: string;
  code: string;
  full_name: string;
  grade: string;
  track: string;
  class_id: string;
  field_of_study: string;
  trade_subject: string;
  field_core_subjects: string[];
  language_level: string;
  pace_preference: string;
  time_budget_minutes: string;
};
