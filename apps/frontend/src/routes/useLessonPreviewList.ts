import { useState } from "react";

import { listLessonPreviews, type LessonPreviewFilters } from "@/features/lesson-preview/api";
import { usePagedQuery } from "@/shared/api/usePagedQuery";
import { tableView } from "@/shared/components/data-table/tableView";

import { NO_FILTERS, withFilter } from "./lessonPreviewFilters";

/** The lesson previews list: the picked filters, the page, and what the table shows for them. */
export function useLessonPreviewList() {
  const [filters, setFilters] = useState(NO_FILTERS);
  const { query, page, setPage } = usePagedQuery({
    queryKey: ["lessonPreviews"],
    filters: [filters.subject, filters.grade, filters.term, filters.week],
    fetchPage: (next) => listLessonPreviews(filters, next),
  });
  const view = tableView(
    { isLoading: query.isLoading, isError: query.isError, rows: query.data?.items },
    {
      empty: "No compiled packs match. Compile one from a lesson plan to preview it here.",
      error: "The packs did not load. Refresh to try again.",
    },
  );

  return {
    filters,
    changeFilter: (key: keyof LessonPreviewFilters, value: string) => setFilters(withFilter(filters, key, value)),
    view,
    page,
    setPage,
    total: query.data?.total ?? 0,
  };
}
