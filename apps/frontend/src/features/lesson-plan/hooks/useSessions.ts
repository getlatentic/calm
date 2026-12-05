import { useQuery } from "@tanstack/react-query";

import { apiFetch } from "@/shared/api/client";

export type SessionSummary = {
  day_index: number;
  grade: string;
  session_id: string;
  session_objectives: string[];
  subject: string;
  subtopic_id: string;
  subtopic_title?: string;
  term: string;
  topic_key: string;
  track: string;
  week: number;
};

type UseSessionsParams = {
  grade: string;
  subject: string;
  term: string;
  week: number;
};

export const useSessions = ({
  subject,
  grade,
  term,
  week,
}: UseSessionsParams) => {
  const track = subject.includes("Further") ? "Further" : "General";

  return useQuery({
    queryKey: ["sessions", subject, term, track, week, grade],
    queryFn: () =>
      apiFetch<SessionSummary[]>(
        `/curriculum/sessions?subject=${encodeURIComponent(
          subject,
        )}&track=${track}&grade=${encodeURIComponent(
          grade,
        )}&term=${encodeURIComponent(term)}&week=${week}`,
      ),
  });
};
