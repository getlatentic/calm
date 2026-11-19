import { apiFetch } from "@/shared/api/client";

/** What a teacher hands a learner: their student ID and starting password. */
export type SignInCard = {
  learner_id: string;
  full_name: string;
  /** The student ID the learner signs in with. */
  username: string;
  password: string;
};

export type ClassSignIn = {
  learner_id: string;
  full_name: string;
  username: string | null;
  /** Still on the starting password; null without a sign-in. */
  must_change: boolean | null;
  starting_password: string | null;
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
