/**
 * Onboardable roles surfaced by the admin "Add user" form. A student login is
 *  paired to an existing StudentProfile (pick the profile in the form).
 */
export type OnboardableRole = "admin" | "rater" | "research_manager" | "student" | "teacher";

export const ONBOARDABLE_ROLES: readonly OnboardableRole[] = [
  "research_manager",
  "teacher",
  "rater",
  "admin",
  "student",
] as const;

/**
 * One row in the admin user list. Role-linked public ids are populated only
 *  for the role that owns them (rater_id for raters, student_id for students).
 */
export type UserSummary = {
  created_at: null | string;
  email: null | string;
  full_name: null | string;
  id: string;
  rater_id: null | string;
  role: string;
  sign_in_id?: null | string;
  /** How they sign in, never the credential; ``sign_in_id`` is a learner's student ID only. */
  sign_in_method: "access_code" | "google" | "none" | "other" | "student_id";
  student_id: null | string;
};

export type UserCreateRequest = {
  /** Give the account an access code (a study account or a plugin); without one they sign in with Google. */
  access_code: boolean;
  email: string;
  full_name: null | string;
  role: OnboardableRole;
  /** Required for role=student: the StudentProfile (public id) to bind. */
  student_id?: null | string;
};

/** The created account, with its access code: shown this once, since the server keeps only its hash. */
export type UserCreated = UserSummary & { access_code: null | string };

/** A slim learner row for the student-login picker (from GET /learners). */
export type PickableLearner = {
  class_name: null | string;
  code: null | string;
  full_name: string;
  student_id: string;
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
