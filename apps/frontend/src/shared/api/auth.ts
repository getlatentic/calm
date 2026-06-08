"use client";

import { apiFetch } from "@/shared/api/client";

/** The resolved caller behind the current request, as reported by the backend. */
export type AuthMe = {
  role: string;
  auth_id: string;
  email: string | null;
  full_name?: string | null;
  teacher_id?: string | null;
  is_research_manager: boolean;
};

/** Fetches the caller's resolved identity + role (driven by the stored access code). */
export async function fetchAuthMe(): Promise<AuthMe> {
  return apiFetch<AuthMe>("/auth/me");
}
