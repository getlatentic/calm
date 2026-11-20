import { AdminPageHeader } from "@/features/admin/AdminPageHeader";
import { PAGE_SIZE } from "@/shared/api/page";
import { DataTable } from "@/shared/components/data-table/DataTable";
import { DataTablePager } from "@/shared/components/data-table/DataTablePager";
import { ListPage } from "@/shared/components/data-table/ListPage";
import { tableView } from "@/shared/components/data-table/tableView";
import { buttonVariants } from "@/shared/components/ui/button";
import { Link, useSearchParams } from "@/shared/router";

import { SCHOOL_COLUMNS } from "../components/schoolColumns";
import { useResearchSchools } from "../hooks/useSchoolSetup";

/** ``/admin/schools``: every school, newest first, so one just created (``?created=``) leads the first page. */
export function ResearchSchoolSetupPage() {
  const createdId = useSearchParams().get("created");
  const { query, page, setPage } = useResearchSchools();
  const total = query.data?.total ?? 0;
  const view = tableView(
    { isLoading: query.isLoading, isError: query.isError, rows: query.data?.items },
    { empty: "No schools yet.", error: "The schools did not load. Refresh to try again." },
  );

  return (
    <ListPage
      header={
        <AdminPageHeader
          title="Schools"
          lede={`${total} ${total === 1 ? "school" : "schools"}: teachers' own workspaces and the study school.`}
          action={
            <Link href="/admin/schools/new" className={buttonVariants()}>
              New school
            </Link>
          }
        />
      }
    >
      <DataTable
        label="Schools"
        columns={SCHOOL_COLUMNS}
        view={view}
        getRowId={(school) => school.id}
        highlightRowId={createdId}
      />
      <DataTablePager page={page} pageSize={PAGE_SIZE} total={total} onPage={setPage} />
    </ListPage>
  );
}
