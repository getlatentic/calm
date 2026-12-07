import { apiFetch } from "@/shared/api/client";
import { type Page, PAGE_SIZE } from "@/shared/api/page";

import type { PickableLearner, StaffRole, UserCreated, UserCreateRequest, UserSummary } from "./types";

/** One page of users by name; optional ``role`` and ``experimentId`` narrow it server-side. */
export const listUsers = async (role: null | string, experimentId: null | string, page: number) => {
  const params = new URLSearchParams({ page: String(page), page_size: String(PAGE_SIZE) });
  if (role) {
    params.set("role", role);
  }
  if (experimentId) {
    params.set("experiment_id", experimentId);
  }
  return apiFetch<Page<UserSummary>>(`/auth/users?${params.toString()}`);
};

/** Onboards a user. For role=rater the server also creates the EvaluationRater. */
export const createUser = async (payload: UserCreateRequest) =>
  apiFetch<UserCreated>("/auth/users", {
    method: "POST",
    body: JSON.stringify(payload),
  });

/** Makes a new access code for the user; their old one stops working. The code comes back only here. */
export const issueAccessCode = async (userId: string) =>
  apiFetch<{ access_code: string }>(`/auth/users/${encodeURIComponent(userId)}/access-code`, { method: "POST" });

/** Changes a staff member's role: teacher, research manager or admin. */
export const changeUserRole = async (userId: string, role: StaffRole) =>
  apiFetch<UserSummary>(`/auth/users/${encodeURIComponent(userId)}/role`, {
    method: "PATCH",
    body: JSON.stringify({ role }),
  });

/** Lists learner profiles for the student-login picker: the newest 100, the most the API sends at once. */
export const listPickableLearners = async () => {
  const response = await apiFetch<Page<PickableLearner>>("/learners?page=1&page_size=100");
  return response.items;
};
