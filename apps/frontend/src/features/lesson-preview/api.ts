import { apiFetch } from "@/shared/api/client";
import { PAGE_SIZE, type Page } from "@/shared/api/page";

/** A lesson plan version compiled into a class pack. */
export type LessonPreview = {
  plan_id: string;
  version_id: string;
  session_id: string;
  subject: string;
  track: string;
  grade: string;
  term?: string | null;
  week?: number | null;
  day_index?: number | null;
  topic?: string | null;
  subtopic?: string | null;
  status: string;
  artefact_id?: string | null;
};

export type LessonPreviewFilters = { subject: string; grade: string; term: string; week: string };

/** Further mathematics is its own track; every other subject is on the general one. */
export const trackOf = (subject: string) => {
  if (!subject) return "";
  return subject.includes("Further") ? "Further" : "General";
};

/** One page of the compiled lessons matching the filters, newest first. */
export const listLessonPreviews = (filters: LessonPreviewFilters, page: number) => {
  const params = new URLSearchParams({ page: String(page), page_size: String(PAGE_SIZE) });
  const track = trackOf(filters.subject);
  Object.entries({ ...filters, track }).forEach(([key, value]) => {
    if (value) params.set(key, value);
  });
  return apiFetch<Page<LessonPreview>>(`/artefacts/lesson-plans/previews?${params.toString()}`);
};
