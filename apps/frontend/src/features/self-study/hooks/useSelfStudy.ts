import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import { useRouter } from "@/shared/router";
import {
  askAboutSection,
  fetchMySessions,
  fetchSession,
  fetchTopics,
  startSession,
  submitAnswers,
  type StudySession,
} from "@/features/self-study/api/selfStudy";

const KEY = ["selfStudy"] as const;
const WRITING_POLL_MS = 1500;

/** The lessons on offer; they change only when a lesson is published or approved. */
export const useTopics = () => useQuery({ queryKey: [...KEY, "topics"], queryFn: fetchTopics, staleTime: 5 * 60_000 });

/** This browser's sessions, for the sidebar. */
export const useMySessions = () => useQuery({ queryKey: [...KEY, "sessions"], queryFn: fetchMySessions });

/** One session, polled while its note is being written so sections appear as they finish. */
export const useStudySession = (sessionId: string) =>
  useQuery({
    queryKey: [...KEY, "session", sessionId],
    queryFn: () => fetchSession(sessionId),
    refetchInterval: (query) => (query.state.data?.status === "writing" ? WRITING_POLL_MS : false),
  });

/** Where a session opens; a guided one offers recorded gaze as its single next step. */
export const sessionPath = (sessionId: string, guided: boolean) => `/self-study/${sessionId}${guided ? "?guided=1" : ""}`;

/** Start a session on a lesson and open it, as the guided demo or on the guest's own choice. */
export function useStartSession() {
  const router = useRouter();
  const client = useQueryClient();
  return useMutation({
    mutationFn: ({ planVersionId }: { planVersionId: string; guided: boolean }) => startSession(planVersionId),
    onSuccess: (session, { guided }) => {
      client.setQueryData([...KEY, "session", session.session_id], session);
      void client.invalidateQueries({ queryKey: [...KEY, "sessions"] });
      router.push(sessionPath(session.session_id, guided));
    },
  });
}

/** Send the quick check's answers; the session switches to writing. */
export function useSubmitAnswers(sessionId: string) {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (answers: Record<string, string>) => submitAnswers(sessionId, answers),
    onSuccess: (session: StudySession) => client.setQueryData([...KEY, "session", sessionId], session),
  });
}

/** Ask the tutor about one section of the note. */
export const useAskAboutSection = (sessionId: string) =>
  useMutation({ mutationFn: ({ stepId, question }: { stepId: string; question: string }) => askAboutSection(sessionId, stepId, question) });
