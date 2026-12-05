import { PAGE_SIZE } from "@/shared/api/page";
import { DataTable } from "@/shared/components/data-table/DataTable";
import { DataTablePager } from "@/shared/components/data-table/DataTablePager";
import { tableView } from "@/shared/components/data-table/tableView";

import type { useWorkQueuePage } from "../hooks/useEvaluation";
import { WORK_ITEM_COLUMNS } from "./workItemColumns";

/** A rater's queue as a table, a page at a time, with the pager under it. */
export function WorkQueueTable({ queue, empty }: { queue: ReturnType<typeof useWorkQueuePage>; empty: string }) {
  const { query, page, setPage } = queue;
  const total = query.data?.total ?? 0;
  const view = tableView(
    { isLoading: query.isLoading, isError: query.isError, rows: query.data?.items },
    { empty, error: "Your queue did not load. Refresh to try again." },
  );
  return (
    <>
      <DataTable label="Your queue" columns={WORK_ITEM_COLUMNS} view={view} getRowId={(item) => `${item.kind}:${item.item_id}`} />
      <DataTablePager page={page} pageSize={PAGE_SIZE} total={total} onPage={setPage} />
    </>
  );
}
