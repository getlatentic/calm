import { useState } from "react";

import { LearnersPanel } from "@/features/learners/components/LearnersPanel";
import { LEARNER_COLUMNS } from "@/features/learners/components/learnerColumns";
import { useLearnerList } from "@/features/learners/hooks/useStudentList";
import { ORDER_LABEL, type LearnerOrder } from "@/features/learners/lib/learnerOrder";
import { AddLearnerDialog } from "@/features/learners/components/AddLearnerDialog";
import { ClassActions } from "@/features/learners/components/ClassActions";
import { EmptyClass } from "@/features/learners/components/EmptyClass";
import { LearnerFilters } from "@/features/learners/components/LearnerFilters";
import { PAGE_SIZE } from "@/shared/api/page";
import { DataTable } from "@/shared/components/data-table/DataTable";
import { DataTablePager } from "@/shared/components/data-table/DataTablePager";
import { ListPage } from "@/shared/components/data-table/ListPage";
import { tableView } from "@/shared/components/data-table/tableView";
import { PageHeader } from "@/shared/components/layouts/PageHeader";
import { Button } from "@/shared/components/ui/button";
import { Input } from "@/shared/components/ui/input";
import { OptionSelect } from "@/shared/components/ui/option-select";
import { WorkspacePage } from "@/shared/components/workspace/WorkspacePage";

const plural = (count: number, word: string) => `${count} ${word}${count === 1 ? "" : "s"}`;

/** ``/app/learners``: the open class, a page at a time, those needing the most help first. */
export function LearnerListPage() {
  const { query, page, setPage, search, setSearch, order, setOrder, filter, setFilter } = useLearnerList();
  const [adding, setAdding] = useState(false);
  const total = query.data?.total ?? 0;
  // Unknown until the first page arrives, so the table's skeleton shows meanwhile.
  const classSize = query.data?.class_size ?? -1;
  const notesToReview = query.data?.notes_to_review ?? 0;
  const view = tableView(
    { isLoading: query.isLoading, isError: query.isError, rows: query.data?.items },
    {
      empty: search.trim() ? `No learner\u2019s name holds \u201c${search.trim()}\u201d.` : "No learners here.",
      error: "The learners did not load. Refresh to try again.",
    },
  );

  return (
    <WorkspacePage panel={<LearnersPanel notesToReview={notesToReview} whose="" />}>
      <ListPage
        as="div"
        header={
          <PageHeader
            title="Learners"
            lede={
              classSize > 0
                ? `${plural(classSize, "learner")}, those who need the most help first, by their latest class test`
                : classSize === 0
                  ? "No learners yet"
                  : undefined
            }
            action={
              // An empty class offers Add learner in its empty state instead.
              classSize > 0 ? (
                <div className="flex items-center gap-2">
                  <Button onClick={() => setAdding(true)}>Add learner</Button>
                  <ClassActions />
                </div>
              ) : null
            }
          />
        }
        toolbar={
          classSize === 0 ? null : (
          <>
            <LearnerFilters
              value={filter}
              onChange={setFilter}
              classSize={Math.max(classSize, 0)}
              counts={query.data?.band_counts}
              notesToReview={notesToReview}
            />
            <Input
              type="search"
              aria-label="Search learners"
              placeholder="Search learners"
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              className="h-8 w-full sm:ml-auto sm:w-56"
            />
            <OptionSelect
              aria-label="Sort"
              size="sm"
              className="w-auto"
              options={(Object.keys(ORDER_LABEL) as LearnerOrder[]).map((key) => ({
                value: key,
                label: `Sort: ${ORDER_LABEL[key].toLowerCase()}`,
              }))}
              value={order}
              onValueChange={(value) => setOrder(value as LearnerOrder)}
            />
          </>
          )
        }
      >
        {classSize === 0 ? (
          <EmptyClass onAdd={() => setAdding(true)} />
        ) : (
          <>
            <DataTable label="Learners" columns={LEARNER_COLUMNS} view={view} getRowId={(learner) => learner.student_id} />
            <DataTablePager page={page} pageSize={PAGE_SIZE} total={total} onPage={setPage} />
          </>
        )}
      </ListPage>
      <AddLearnerDialog open={adding} onOpenChange={setAdding} />
    </WorkspacePage>
  );
}
