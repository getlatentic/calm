/** Onboardable roles surfaced by the admin "Add user" form. Students aren't
 *  here — they get logins paired to existing StudentProfile rows separately. */
export type OnboardableRole = "research_manager" | "teacher" | "rater" | "admin";

export const ONBOARDABLE_ROLES: readonly OnboardableRole[] = [
  "research_manager",
  "teacher",
  "rater",
  "admin",
] as const;

/** One row in the admin user list. Role-linked public ids are populated only
 *  for the role that owns them (rater_id for raters, student_id for students). */
export type UserSummary = {
  id: string;
  auth_id: string;
  email: string | null;
  full_name: string | null;
  role: string;
  created_at: string | null;
  rater_id: string | null;
  student_id: string | null;
};

export type UserCreateRequest = {
  code: string;
  email: string;
  full_name: string | null;
  role: OnboardableRole;
};
