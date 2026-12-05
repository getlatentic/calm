import type { ReviewNoteSection } from "@calm/react";

import { apiFetch } from "@/shared/api/client";

/** A lesson a guest may study. */
export type Topic = {
  grade: null | string;
  plan_version_id: string;
  subject: null | string;
  term: null | string;
  title: string;
  topic: null | string;
  week: null | number;
};

/** Where a session stands. */
export type SessionStatus = "failed" | "ready" | "writing";

/** A guest's session on a lesson: the lesson's note, or the wait while it is first written. */
export type StudySession = {
  failure: null | string;
  plan_version_id: string;
  sections_read: number;
  sections_total: null | number;
  session_id: string;
  status: SessionStatus;
  steps: ReviewNoteSection[];
  title: string;
};

/** A guest's earlier session, for the sidebar. */
export type SessionSummary = { created_at: string; session_id: string; status: SessionStatus; title: string; };

/** The tutor's answer about one section. */
export type TutorReply = { answer: string; refused: boolean };

/** One guest session as a teacher sees it. */
export type OverviewRow = {
  created_at: string;
  questions_asked: number;
  sections_read: number;
  sections_total: null | number;
  session_id: string;
  status: SessionStatus;
  title: string;
};

const GUEST_KEY = "calm:self-study:guest";
const GUEST_HEADER = "x-self-study-guest";

/** The reason a refused request gives (`too_many_requests`, `guest_unknown`, …), if any. */
export function refusalOf(error: unknown): null | string {
  if (!(error instanceof Error)) return null;
  try {
    const {detail} = (JSON.parse(error.message) as { detail?: unknown });
    return typeof detail === "string" ? detail : null;
  } catch {
    return null;
  }
}

async function guestToken(): Promise<string> {
  const kept = localStorage.getItem(GUEST_KEY);
  if (kept) return kept;
  const { guest_token: token } = await apiFetch<{ guest_token: string }>("/self-study/guests", { method: "POST" });
  localStorage.setItem(GUEST_KEY, token);
  return token;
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

/** Start a session on a lesson: returns it with the lesson's note, or writing one. */
export const startSession = (planVersionId: string) =>
  asGuest<StudySession>("/self-study/sessions", json({ plan_version_id: planVersionId }));

/** Ask about one section of the note. */
export const askAboutSection = (sessionId: string, stepId: string, question: string) =>
  asGuest<TutorReply>(`/self-study/sessions/${sessionId}/questions`, json({ step_id: stepId, question }));

/** Keep how far the guest has read. */
export const recordReading = (sessionId: string, sectionsRead: number) =>
  asGuest<void>(`/self-study/sessions/${sessionId}/reading`, json({ sections_read: sectionsRead }));

/** The teacher's list of guest sessions (staff only). */
export const fetchOverview = () => apiFetch<OverviewRow[]>("/self-study/overview");
