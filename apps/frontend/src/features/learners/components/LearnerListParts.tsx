import { PAGE_SIZE } from "@/shared/api/page";
import { DataTable } from "@/shared/components/data-table/DataTable";
import { DataTablePager } from "@/shared/components/data-table/DataTablePager";
import { Button } from "@/shared/components/ui/button";

import type { useLearnerListPage } from "../hooks/useLearnerListPage";

import { ClassActions } from "./ClassActions";
import { EmptyClass } from "./EmptyClass";
import { LEARNER_COLUMNS } from "./learnerColumns";
import { ListToolbar } from "./LearnerListToolbar";

type Page = ReturnType<typeof useLearnerListPage>;

/** An empty class offers Add learner in its empty state instead. */
export function ListActions({ onAdd }: { onAdd: () => void }) {
  return (
    <div className="flex items-center gap-2">
      <Button onClick={onAdd}>Add learner</Button>
      <ClassActions />
    </div>
  );
}

/** The class list's filter, search and sort, as the page has them set. */
export function ClassListToolbar({ page }: { page: Page }) {
  const { list } = page;
  return (
    <ListToolbar
      filter={{
        value: list.filter,
        onChange: list.setFilter,
        classSize: page.classSize,
        counts: page.bandCounts,
        notesToReview: page.notesToReview,
      }}
      search={{ value: list.search, onChange: list.setSearch }}
      sort={{ value: list.order, onChange: list.setOrder }}
    />
  );
}

/** The table and its pager, or the prompt to add a first learner. */
export function ClassListBody({ page }: { page: Page }) {
  if (page.isEmptyClass) {
    return <EmptyClass onAdd={page.startAdding} />;
  }
  return (
    <>
      <DataTable
        columns={LEARNER_COLUMNS}
        getRowId={(learner) => learner.student_id}
        label="Learners"
        view={page.view}
      />
      <DataTablePager page={page.list.page} pageSize={PAGE_SIZE} total={page.total} onPage={page.list.setPage} />
    </>
  );
}
