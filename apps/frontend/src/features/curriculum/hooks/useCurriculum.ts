import { useQuery } from "@tanstack/react-query";

import { apiFetch } from "@/shared/api/client";

export type CurriculumTopic = {
  general_objectives: string[];
  grade: string;
  subject: string;
  term: string;
  topic: string;
  topic_key: string;
  track: string;
  week: number;
};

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

export const useCurriculumTopics = (params: {
  grade?: string;
  subject?: string;
  term?: string;
  week?: number;
}) => useQuery({
    queryKey: ["curriculum", "topics", params],
    queryFn: () => {
      const queryParams = new URLSearchParams();
      if (params.subject) queryParams.append("subject", params.subject);
      if (params.grade) queryParams.append("grade", params.grade);
      if (params.term) queryParams.append("term", params.term);
      if (params.week) queryParams.append("week", params.week.toString());

      if (params.subject?.includes("Further")) {
        queryParams.append("track", "Further");
      } else if (params.subject) {
        queryParams.append("track", "General");
      }

      return apiFetch<CurriculumTopic[]>(
        `/curriculum/topics?${queryParams.toString()}`
      );
    },
    enabled: !!params.subject && !!params.grade && !!params.term,
  });

export const useCurriculumSessions = (params: {
  grade: string;
  subject: string;
  term: string;
  week: number;
}) => {
  const track = params.subject.includes("Further") ? "Further" : "General";
  return useQuery({
    queryKey: ["curriculum", "sessions", params],
    queryFn: () =>
      apiFetch<SessionSummary[]>(
        `/curriculum/sessions?subject=${encodeURIComponent(
          params.subject
        )}&track=${track}&grade=${encodeURIComponent(
          params.grade
        )}&term=${encodeURIComponent(params.term)}&week=${params.week}`
      ),
    enabled:
      !!params.subject && !!params.grade && !!params.term && !!params.week,
  });
};

export const useCurriculum = () => ({
    useCurriculumTopics,
    useCurriculumSessions,
  });
