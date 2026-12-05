import { apiFetch } from "@/shared/api/client";
import { type Page, PAGE_SIZE } from "@/shared/api/page";

/** A lesson plan version compiled into a class pack. */
export type LessonPreview = {
  artefact_id?: null | string;
  day_index?: null | number;
  grade: string;
  plan_id: string;
  session_id: string;
  status: string;
  subject: string;
  subtopic?: null | string;
  term?: null | string;
  topic?: null | string;
  track: string;
  version_id: string;
  week?: null | number;
};

export type LessonPreviewFilters = { grade: string; subject: string; term: string; week: string };

/** Further mathematics is its own track; every other subject is on the general one. */
export const trackOf = (subject: string) => {
  if (!subject) {
    return "";
  }
  return subject.includes("Further") ? "Further" : "General";
};

/** One page of the compiled lessons matching the filters, newest first. */
export const listLessonPreviews = (filters: LessonPreviewFilters, page: number) => {
  const params = new URLSearchParams({ page: String(page), page_size: String(PAGE_SIZE) });
  const track = trackOf(filters.subject);
  Object.entries({ ...filters, track }).forEach(([key, value]) => {
    if (value) {
      params.set(key, value);
    }
  });
  return apiFetch<Page<LessonPreview>>(`/artefacts/lesson-plans/previews?${params.toString()}`);
};
