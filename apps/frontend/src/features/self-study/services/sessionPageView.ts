import type { StudySession } from "@/features/self-study/api/selfStudy";

export type SessionPageView =
  | { kind: "loading" }
  | { kind: "notFound" }
  | { kind: "preparing"; session: StudySession }
  | { kind: "reading"; session: StudySession };

/** What a session page shows: the wait, the missing session, the lesson, or the lesson being made. */
export function resolveSessionPage(load: {
  isError: boolean;
  isLoading: boolean;
  session: StudySession | undefined;
}): SessionPageView {
  if (load.isLoading) {
    return { kind: "loading" };
  }
  if (load.isError || !load.session) {
    return { kind: "notFound" };
  }
  if (load.session.status === "ready") {
    return { kind: "reading", session: load.session };
  }
  return { kind: "preparing", session: load.session };
}
