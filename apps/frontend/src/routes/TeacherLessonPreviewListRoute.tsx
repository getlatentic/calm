import type { ComponentProps } from "react";

import type { LessonPreviewFilters } from "@/features/lesson-preview/api";

import { LESSON_PREVIEW_COLUMNS } from "@/features/lesson-preview/lessonPreviewColumns";
import { PAGE_SIZE } from "@/shared/api/page";
import { DataTable } from "@/shared/components/data-table/DataTable";
import { DataTablePager } from "@/shared/components/data-table/DataTablePager";
import { ListPage } from "@/shared/components/data-table/ListPage";
import { PageHeader } from "@/shared/components/layouts/PageHeader";
import { OptionSelect } from "@/shared/components/ui/option-select";

import { FILTERS, selectedValue } from "./lessonPreviewFilters";
import { useLessonPreviewList } from "./useLessonPreviewList";

type LessonPreviewFilterKey = keyof LessonPreviewFilters;

type FilterSelectProps = {
  filter: (typeof FILTERS)[number];
  filters: LessonPreviewFilters;
  onChange: (key: LessonPreviewFilterKey, value: string) => void;
};

function FilterSelect({ filter, filters, onChange }: FilterSelectProps) {
  const select = {
    "aria-label": filter.label,
    size: "sm",
    className: "w-auto min-w-36",
    options: filter.options,
    value: selectedValue(filters, filter.key),
    onValueChange: (value) => onChange(filter.key, value),
  } satisfies ComponentProps<typeof OptionSelect>;
  return <OptionSelect {...select} />;
}

/** ``/app/lesson-preview``: the lessons compiled into a class pack, a page at a time, to open one. */
export function TeacherLessonPreviewListRoute() {
  const list = useLessonPreviewList();

  return (
    <ListPage
      header={
        <PageHeader lede="Open a lesson's compiled pack, its review or its assessment." title="Lesson previews" />
      }
      toolbar={FILTERS.map((filter) => (
        <FilterSelect key={filter.key} filter={filter} filters={list.filters} onChange={list.changeFilter} />
      ))}
    >
      <DataTable
        columns={LESSON_PREVIEW_COLUMNS}
        getRowId={(lesson) => lesson.version_id}
        label="Lesson previews"
        view={list.view}
      />
      <DataTablePager page={list.page} pageSize={PAGE_SIZE} total={list.total} onPage={list.setPage} />
    </ListPage>
  );
}
