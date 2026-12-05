import { apiFetch } from "@/shared/api/client";

/** What a teacher hands a learner: their student ID and starting password. */
export type SignInCard = {
  full_name: string;
  learner_id: string;
  password: string;
  /** The student ID the learner signs in with. */
  username: string;
};

export type ClassSignIn = {
  full_name: string;
  learner_id: string;
  /** Still on the starting password; null without a sign-in. */
  must_change: boolean | null;
  starting_password: null | string;
  username: null | string;
};

export const addLearner = (classId: string, learner: { first_name: string; surname: string }) =>
  apiFetch<SignInCard>(`/classes/${classId}/learners`, {
    method: "POST",
    body: JSON.stringify(learner),
  });

export const getClassSignIns = (classId: string) =>
  apiFetch<ClassSignIn[]>(`/classes/${classId}/sign-ins`);

/** Put the learner's password back to their surname, or give them a sign-in. */
export const resetSignIn = (learnerId: string) =>
  apiFetch<SignInCard>(`/learners/${encodeURIComponent(learnerId)}/sign-in`, { method: "POST" });
