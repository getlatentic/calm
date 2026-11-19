import { apiFetch } from "@/shared/api/client";

export type LearnerSignedIn = { session_token: string; must_change: boolean };

export const signInLearner = (username: string, password: string) =>
  apiFetch<LearnerSignedIn>("/auth/learner", {
    method: "POST",
    body: JSON.stringify({ username, password }),
  });

export const changeLearnerPassword = (current: string, next: string) =>
  apiFetch<void>("/auth/learner/password", {
    method: "POST",
    body: JSON.stringify({ current, new: next }),
  });
