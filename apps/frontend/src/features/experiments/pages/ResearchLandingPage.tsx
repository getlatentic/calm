import { PAGE_SIZE } from "@/shared/api/page";
import { DataTable } from "@/shared/components/data-table/DataTable";
import { DataTablePager } from "@/shared/components/data-table/DataTablePager";
import { ListPage } from "@/shared/components/data-table/ListPage";
import { tableView } from "@/shared/components/data-table/tableView";
import { PageHeader } from "@/shared/components/layouts/PageHeader";
import { buttonVariants } from "@/shared/components/ui/button";
import { Link } from "@/shared/router";

import { INVESTIGATION_COLUMNS } from "../components/investigationColumns";
import { useInvestigationPage, usePublishedStudy } from "../hooks/useInvestigations";

const STUDY_MISSING_LEDE = "The MSc study is not loaded: its experiment data was not fetched on this server.";

/** Research home: every study, running ones first, a page at a time. A study is what you open. */
export function ResearchLandingPage() {
  const { query, page, setPage } = useInvestigationPage();
  const studyMissing = usePublishedStudy().data?.imported === false;
  const total = query.data?.total ?? 0;
  const lede = studyMissing ? STUDY_MISSING_LEDE : undefined;
  const view = tableView(
    { isLoading: query.isLoading, isError: query.isError, rows: query.data?.items },
    { empty: "No studies yet.", error: "The studies did not load. Refresh to try again." },
  );

  return (
    <ListPage
      header={
        <PageHeader
          action={
            <Link className={buttonVariants()} href="/research/investigations/new">
              New study
            </Link>
          }
          lede={lede}
          title="Studies"
        />
      }
    >
      <DataTable
        columns={INVESTIGATION_COLUMNS}
        getRowId={(study) => study.investigation_id}
        label="Studies"
        view={view}
      />
      <DataTablePager page={page} pageSize={PAGE_SIZE} total={total} onPage={setPage} />
    </ListPage>
  );
}
