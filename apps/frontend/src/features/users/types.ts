/** Onboardable roles surfaced by the admin "Add user" form. A student login is
 *  paired to an existing StudentProfile (pick the profile in the form). */
export type OnboardableRole = "research_manager" | "teacher" | "rater" | "admin" | "student";

export const ONBOARDABLE_ROLES: readonly OnboardableRole[] = [
  "research_manager",
  "teacher",
  "rater",
  "admin",
  "student",
] as const;

/** One row in the admin user list. Role-linked public ids are populated only
 *  for the role that owns them (rater_id for raters, student_id for students). */
export type UserSummary = {
  id: string;
  /** How they sign in, never the credential; ``sign_in_id`` is a learner's student ID only. */
  sign_in_method: "google" | "student_id" | "access_code" | "none" | "other";
  sign_in_id?: string | null;
  email: string | null;
  full_name: string | null;
  role: string;
  created_at: string | null;
  rater_id: string | null;
  student_id: string | null;
};

export type UserCreateRequest = {
  /** An access code for a study account or a plugin; null for a person who signs in with Google. */
  code: string | null;
  email: string;
  full_name: string | null;
  role: OnboardableRole;
  /** Required for role=student: the StudentProfile (public id) to bind. */
  student_id?: string | null;
};

/** A slim learner row for the student-login picker (from GET /learners). */
export type PickableLearner = {
  student_id: string;
  full_name: string;
  class_name: string | null;
  code: string | null;
};

/** The roles user management can change between. Raters and students keep theirs. */
export const STAFF_ROLES = ["teacher", "research_manager", "admin"] as const;
export type StaffRole = (typeof STAFF_ROLES)[number];
export const STAFF_ROLE_LABELS: Record<StaffRole, string> = {
  teacher: "Teacher",
  research_manager: "Researcher",
  admin: "Admin",
};

/** What each staff role can do, in a line. */
export const STAFF_ROLE_DESCRIPTIONS: Record<StaffRole, string> = {
  teacher: "Plans and teaches the classes they are given.",
  research_manager: "Runs studies and experiments, and their ratings.",
  admin: "Manages accounts, schools and operations, and teaches too.",
};
