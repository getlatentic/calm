import { apiFetch } from "@/shared/api/client";

/** The resolved caller behind the current request, as reported by the backend. */
export type AuthMe = {
  auth_id: string;
  email: null | string;
  full_name?: null | string;
  is_research_manager: boolean;
  /** A learner still on their starting password changes it before anything else. */
  password_change_required?: boolean;
  /** Public scope ids — populated per role; null for other roles. */
  rater_id?: null | string;
  role: string;
  sign_in_id?: null | string;
  /** How they sign in, without the credential; ``sign_in_id`` is a learner's student ID. */
  sign_in_method: "access_code" | "google" | "none" | "other" | "student_id";
  student_id?: null | string;
  teacher_id?: null | string;
};

/** Tags every UI place that branches on role, so the union stays one source of truth. */
export type ResearchRole =
  | "admin"
  | "anonymous"
  | "rater"
  | "research_manager"
  | "student"
  | "teacher";

export const KNOWN_ROLES: readonly ResearchRole[] = [
  "research_manager",
  "admin",
  "teacher",
  "rater",
  "student",
  "anonymous",
] as const;

/** Fetches the caller's resolved identity + role (driven by the stored access code). */
export async function fetchAuthMe(): Promise<AuthMe> {
  return apiFetch<AuthMe>("/auth/me");
}
