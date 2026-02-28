import { StudentFormState, StudentProfile } from "../types";

export const emptyForm = (
  defaults?: Partial<StudentFormState>
): StudentFormState => ({
  student_id: "",
  code: "",
  full_name: "",
  grade: "SS1",
  track: "General",
  class_id: "",
  field_of_study: "",
  trade_subject: "",
  field_core_subjects: [],
  language_level: "",
  pace_preference: "",
  time_budget_minutes: "",
  ...defaults,
});

export const toApiPayload = (payload: StudentFormState) => ({
  student_id: payload.student_id || null, // Allow backend to generate if empty
  code: payload.code,
  full_name: payload.full_name,
  grade: payload.grade,
  track: payload.track,
  class_id: payload.class_id || null,
  field_of_study: payload.field_of_study || null,
  trade_subject: payload.trade_subject || null,
  field_core_subjects: payload.field_core_subjects.length
    ? payload.field_core_subjects
    : null,
  language_level: payload.language_level || null,
  pace_preference: payload.pace_preference || null,
  time_budget_minutes: payload.time_budget_minutes
    ? Number(payload.time_budget_minutes)
    : null,
});

export const mapProfileToForm = (
  student: StudentProfile
): StudentFormState => ({
  student_id: student.student_id,
  code: student.code ?? "",
  full_name: student.full_name,
  grade: student.grade,
  track: student.track,
  class_id: student.class_id ?? "",
  field_of_study: student.field_of_study ?? "",
  trade_subject: student.trade_subject ?? "",
  field_core_subjects: student.field_core_subjects ?? [],
  language_level: student.language_level ?? "",
  pace_preference: student.pace_preference ?? "",
  time_budget_minutes: student.time_budget_minutes?.toString() ?? "",
});
