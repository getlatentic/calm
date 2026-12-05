import { apiFetch } from "@/shared/api/client";

export type LearnerSignedIn = { must_change: boolean; session_token: string; };

export const signInLearner = (username: string, password: string) =>
  apiFetch<LearnerSignedIn>("/auth/learner", {
    method: "POST",
    body: JSON.stringify({ username, password }),
  });

export const changeLearnerPassword = (current: string, next: string) =>
  apiFetch<undefined>("/auth/learner/password", {
    method: "POST",
    body: JSON.stringify({ current, new: next }),
  });
