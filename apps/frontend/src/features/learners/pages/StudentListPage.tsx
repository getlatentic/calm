import { LearnersPanel } from "@/features/learners/components/LearnersPanel";
import { LEARNER_COLUMNS } from "@/features/learners/components/learnerColumns";
import { useLearnerList } from "@/features/learners/hooks/useStudentList";
import { ORDER_LABEL, type LearnerOrder } from "@/features/learners/lib/learnerOrder";
import { SIGN_IN_CARDS_PATH } from "@/features/learners/pages/NewStudentPage";
import { useTeachingWorkspace } from "@/features/teaching-workspace/context/TeachingWorkspaceContext";
import { formatClassLabel } from "@/features/teaching-workspace/lib/labels";
import { PAGE_SIZE } from "@/shared/api/page";
import { DataTable } from "@/shared/components/data-table/DataTable";
import { DataTablePager } from "@/shared/components/data-table/DataTablePager";
import { ListPage } from "@/shared/components/data-table/ListPage";
import { tableView } from "@/shared/components/data-table/tableView";
import { PageHeader } from "@/shared/components/layouts/PageHeader";
import { buttonVariants } from "@/shared/components/ui/button";
import { Input } from "@/shared/components/ui/input";
import { OptionSelect } from "@/shared/components/ui/option-select";
import { WorkspacePage } from "@/shared/components/workspace/WorkspacePage";
import { Link } from "@/shared/router";

const plural = (count: number, word: string) => `${count} ${word}${count === 1 ? "" : "s"}`;

/** ``/app/learners``: the open class, a page at a time, those needing the most help first. */
export function LearnerListPage() {
  const { currentWorkspace } = useTeachingWorkspace();
  const { query, page, setPage, search, setSearch, order, setOrder } = useLearnerList();
  const total = query.data?.total ?? 0;
  const notesToReview = query.data?.notes_to_review ?? 0;
  const view = tableView(
    { isLoading: query.isLoading, isError: query.isError, rows: query.data?.items },
    { empty: "No learners to show. Add one, or clear the search.", error: "The learners did not load. Refresh to try again." },
  );

  return (
    <WorkspacePage panel={<LearnersPanel notesToReview={notesToReview} whose="" />}>
      <ListPage
        as="div"
        header={
          <PageHeader
            title="Learners"
            lede={[
              currentWorkspace ? formatClassLabel(currentWorkspace) : null,
              plural(total, "learner"),
              notesToReview > 0 ? `${plural(notesToReview, "note")} to review` : null,
            ]
              .filter(Boolean)
              .join(" · ")}
            action={
              <div className="flex items-center gap-2">
                <Link href={SIGN_IN_CARDS_PATH} className={buttonVariants({ variant: "outline" })}>
                  Sign-in cards
                </Link>
                <Link href="/app/learners/new" className={buttonVariants()}>
                  Add learner
                </Link>
              </div>
            }
          />
        }
        toolbar={
          <>
            <Input
              type="search"
              aria-label="Search learners"
              placeholder="Search learners"
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              className="h-8 w-64"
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
        }
      >
        <DataTable label="Learners" columns={LEARNER_COLUMNS} view={view} getRowId={(learner) => learner.student_id} />
        <DataTablePager page={page} pageSize={PAGE_SIZE} total={total} onPage={setPage} />
      </ListPage>
    </WorkspacePage>
  );
}
