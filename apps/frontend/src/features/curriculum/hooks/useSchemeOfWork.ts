import { useQuery } from "@tanstack/react-query";

import { apiFetch } from "@/shared/api/client";

export type LessonPeriod = {
  id: string;
  period_number: number;
  scheme_of_work_id: string;
  subtopic_id: null | string;
  subtopic_title: null | string;
  title: null | string;
};

export type SchemeOfWork = {
  id: string;
  lesson_periods: LessonPeriod[];
  objectives: null | Record<string, unknown>;
  /** ISO date the week starts, when the school has set the term's dates. */
  starts_on?: null | string;
  term_class_subject_id: string;
  title: string;
  week_number: number;
};

export type TermClassSubject = {
  course_id: string;
  current_week_number?: null | number;
  id: string;
  term: string;
  weeks: SchemeOfWork[];
  year: string;
};

/**
 * Fetch scheme-of-work data by TermClassSubject ID.
 */
export const useSchemeOfWork = (tcsId: string | undefined) =>
  useQuery({
    queryKey: ["teaching", "term-class-subject", tcsId],
    queryFn: () => {
      if (!tcsId) {
        throw new Error("TCS ID required");
      }
      return apiFetch<TermClassSubject>(`/teaching/term-class-subjects/by-id/${tcsId}`);
    },
    enabled: !!tcsId,
  });
