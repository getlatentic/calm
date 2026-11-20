import { useState } from "react";

import { listLessonPreviews, type LessonPreviewFilters } from "@/features/lesson-preview/api";
import { LESSON_PREVIEW_COLUMNS } from "@/features/lesson-preview/lessonPreviewColumns";
import { PAGE_SIZE } from "@/shared/api/page";
import { usePagedQuery } from "@/shared/api/usePagedQuery";
import { DataTable } from "@/shared/components/data-table/DataTable";
import { DataTablePager } from "@/shared/components/data-table/DataTablePager";
import { ListPage } from "@/shared/components/data-table/ListPage";
import { tableView } from "@/shared/components/data-table/tableView";
import { PageHeader } from "@/shared/components/layouts/PageHeader";
import { OptionSelect } from "@/shared/components/ui/option-select";

const ALL = "all";
const NO_FILTERS: LessonPreviewFilters = { subject: "", grade: "", term: "", week: "" };

const withAll = (allLabel: string, values: string[], label = (value: string) => value) => [
  { value: ALL, label: allLabel },
  ...values.map((value) => ({ value, label: label(value) })),
];

const FILTERS: { key: keyof LessonPreviewFilters; label: string; options: { value: string; label: string }[] }[] = [
  { key: "grade", label: "Class", options: withAll("All classes", ["SS1"]) },
  { key: "subject", label: "Subject", options: withAll("All subjects", ["Mathematics (General)", "Mathematics (Further)"]) },
  { key: "term", label: "Term", options: withAll("All terms", ["First Term", "Second Term", "Third Term"]) },
  {
    key: "week",
    label: "Week",
    options: withAll(
      "All weeks",
      Array.from({ length: 13 }, (_, index) => String(index + 1)),
      (week) => `Week ${week}`,
    ),
  },
];

/** ``/app/lesson-preview``: the lessons compiled into a class pack, a page at a time, to open one. */
export function TeacherLessonPreviewListRoute() {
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

  return (
    <ListPage
      header={<PageHeader title="Lesson previews" lede="Open a lesson's compiled pack, its review or its assessment." />}
      toolbar={FILTERS.map((filter) => (
        <OptionSelect
          key={filter.key}
          aria-label={filter.label}
          size="sm"
          className="w-auto min-w-36"
          options={filter.options}
          value={filters[filter.key] || ALL}
          onValueChange={(value) => setFilters({ ...filters, [filter.key]: value === ALL ? "" : value })}
        />
      ))}
    >
      <DataTable label="Lesson previews" columns={LESSON_PREVIEW_COLUMNS} view={view} getRowId={(lesson) => lesson.version_id} />
      <DataTablePager page={page} pageSize={PAGE_SIZE} total={query.data?.total ?? 0} onPage={setPage} />
    </ListPage>
  );
}
