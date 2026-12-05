import { PAGE_SIZE } from "@/shared/api/page";
import { DataTable } from "@/shared/components/data-table/DataTable";
import { DataTablePager } from "@/shared/components/data-table/DataTablePager";
import { ListPage } from "@/shared/components/data-table/ListPage";
import { PageHeader } from "@/shared/components/layouts/PageHeader";

import { ExperimentFiltersDialog, ExperimentsToolbar, NewExperimentLink } from "../components/ExperimentsListParts";
import { useExperimentsList } from "../hooks/useExperimentsList";
import type { Hypothesis } from "../lib/experiments";

type ExperimentsPageProps = {
  title?: string;
  hypothesis?: Hypothesis;
  actionPathPrefix?: string;
};

/** Every experiment, a page at a time, searchable and filterable; a hypothesis lane locks its hypothesis. */
export function ExperimentsPage({ title = "Experiments", hypothesis, actionPathPrefix = "/research/experiments" }: ExperimentsPageProps) {
  const list = useExperimentsList({ title, hypothesis, actionPathPrefix });
  const dialog = {
    open: list.filtersOpen,
    onOpenChange: list.setFiltersOpen,
    filters: list.filters,
    onChange: list.setFilters,
    lockedHypothesis: hypothesis,
    onReset: list.resetFilters,
    workspaces: list.workspaces,
  };
  return (
    <ListPage
      header={<PageHeader title={list.heading} lede={list.lede} action={<NewExperimentLink />} />}
      toolbar={<ExperimentsToolbar searchText={list.searchText} onSearch={list.search} filtersLabel={list.filtersLabel} onOpenFilters={list.openFilters} />}
    >
      <DataTable label="Experiments" columns={list.columns} view={list.view} getRowId={(experiment) => experiment.experiment_id} />
      <DataTablePager page={list.page} pageSize={PAGE_SIZE} total={list.total} onPage={list.setPage} />
      <ExperimentFiltersDialog {...dialog} />
    </ListPage>
  );
}
