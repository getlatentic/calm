import { useQuery } from "@tanstack/react-query";
import { apiFetch } from "@/shared/api/client";

export type SyllabusDay = {
  id: string;
  week_id: string;
  day_number: number;
  sub_topic: string;
  description: string | null;
};

export type SyllabusWeek = {
  id: string;
  scheme_id: string;
  week_number: number;
  topic: string;
  objectives: Record<string, unknown> | null;
  days: SyllabusDay[];
};

export type SchemeOfWork = {
  id: string;
  course_id: string;
  term: string;
  year: string;
  weeks: SyllabusWeek[];
};

export const useSchemeOfWork = (
  courseId: string | undefined,
  term?: string
) => {
  return useQuery({
    queryKey: ["personalization", "scheme", courseId, term],
    queryFn: () => {
      if (!courseId) throw new Error("Course ID required");
      // Build query params
      const params = new URLSearchParams();
      if (term) params.append("term", term);

      const queryString = params.toString();
      const url = `/personalization/schemes/${courseId}${
        queryString ? `?${queryString}` : ""
      }`;

      return apiFetch<SchemeOfWork>(url);
    },
    enabled: !!courseId,
  });
};
