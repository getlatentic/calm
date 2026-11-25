import type { ReviewNoteSection } from "@calm/react";

import { apiFetch } from "@/shared/api/client";

/** A lesson a guest may study. */
export type Topic = {
  plan_version_id: string;
  title: string;
  topic: string | null;
  subject: string | null;
  grade: string | null;
  term: string | null;
  week: number | null;
  quick_check_length: number;
};

/**
 * One quick-check question: a choice question has options and never its answer key; a
 * self-marked one has the model answer, shown once the learner has had a go.
 */
export type CheckQuestion = {
  item_id: string;
  kind: "choice" | "self_marked";
  stem: string;
  options: Record<string, string> | null;
  answer: string | null;
};

/** Where a session stands. */
export type SessionStatus = "checking" | "writing" | "ready" | "failed";

/** A guest's session on a lesson: the quick check while open, then the note as it is written. */
export type StudySession = {
  session_id: string;
  plan_version_id: string;
  title: string;
  status: SessionStatus;
  questions: CheckQuestion[];
  questions_correct: number | null;
  questions_total: number | null;
  overall_band: string | null;
  sections_total: number | null;
  steps: ReviewNoteSection[];
  sections_read: number;
  failure: string | null;
};

/** A guest's earlier session, for the sidebar. */
export type SessionSummary = { session_id: string; title: string; status: SessionStatus; created_at: string };

/** The tutor's answer about one section. */
export type TutorReply = { answer: string; refused: boolean };

/** One guest session as a teacher sees it. */
export type OverviewRow = {
  session_id: string;
  title: string;
  overall_band: string | null;
  status: SessionStatus;
  sections_read: number;
  sections_total: number | null;
  questions_asked: number;
  created_at: string;
};

const GUEST_KEY = "calm:self-study:guest";
const GUEST_HEADER = "x-self-study-guest";

/** The reason a refused request gives (`too_many_requests`, `guest_unknown`, …), if any. */
export function refusalOf(error: unknown): string | null {
  if (!(error instanceof Error)) return null;
  try {
    const detail = (JSON.parse(error.message) as { detail?: unknown }).detail;
    return typeof detail === "string" ? detail : null;
  } catch {
    return null;
  }
}

async function guestToken(): Promise<string> {
  const kept = localStorage.getItem(GUEST_KEY);
  if (kept) return kept;
  const { guest_token } = await apiFetch<{ guest_token: string }>("/self-study/guests", { method: "POST" });
  localStorage.setItem(GUEST_KEY, guest_token);
  return guest_token;
}

/** A request as this browser's guest; a token the server no longer knows is replaced once. */
async function asGuest<T>(path: string, init: RequestInit = {}): Promise<T> {
  const send = async () =>
    apiFetch<T>(path, { ...init, headers: { ...(init.headers ?? {}), [GUEST_HEADER]: await guestToken() } });
  try {
    return await send();
  } catch (error) {
    if (refusalOf(error) !== "guest_unknown") throw error;
    localStorage.removeItem(GUEST_KEY);
    return send();
  }
}

const json = (body: unknown): RequestInit => ({ method: "POST", body: JSON.stringify(body) });

/** The lessons on offer. */
export const fetchTopics = () => apiFetch<Topic[]>("/self-study/topics");

/** This browser's sessions, newest first. */
export const fetchMySessions = () => asGuest<SessionSummary[]>("/self-study/sessions");

/** One session as it stands. */
export const fetchSession = (sessionId: string) => asGuest<StudySession>(`/self-study/sessions/${sessionId}`);

/** Start a session on a lesson: returns its quick check. */
export const startSession = (planVersionId: string) =>
  asGuest<StudySession>("/self-study/sessions", json({ plan_version_id: planVersionId }));

/** Send the quick check's answers, by item id; the note starts being written. */
export const submitAnswers = (sessionId: string, answers: Record<string, string>) =>
  asGuest<StudySession>(`/self-study/sessions/${sessionId}/answers`, json({ answers }));

/** Ask about one section of the note. */
export const askAboutSection = (sessionId: string, stepId: string, question: string) =>
  asGuest<TutorReply>(`/self-study/sessions/${sessionId}/questions`, json({ step_id: stepId, question }));

/** Keep how far the guest has read. */
export const recordReading = (sessionId: string, sectionsRead: number) =>
  asGuest<void>(`/self-study/sessions/${sessionId}/reading`, json({ sections_read: sectionsRead }));

/** The teacher's list of guest sessions (staff only). */
export const fetchOverview = () => apiFetch<OverviewRow[]>("/self-study/overview");
