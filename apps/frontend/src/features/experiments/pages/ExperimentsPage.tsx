import { PAGE_SIZE } from "@/shared/api/page";
import { DataTable } from "@/shared/components/data-table/DataTable";
import { DataTablePager } from "@/shared/components/data-table/DataTablePager";
import { ListPage } from "@/shared/components/data-table/ListPage";
import { PageHeader } from "@/shared/components/layouts/PageHeader";

import type { Hypothesis } from "../lib/experiments";

import { ExperimentFiltersDialog, ExperimentsToolbar, NewExperimentLink } from "../components/ExperimentsListParts";
import { useExperimentsList } from "../hooks/useExperimentsList";

type ExperimentsPageProps = {
  actionPathPrefix?: string;
  hypothesis?: Hypothesis;
  title?: string;
};

/** Every experiment, a page at a time, searchable and filterable; a hypothesis lane locks its hypothesis. */
export function ExperimentsPage({
  title = "Experiments",
  hypothesis,
  actionPathPrefix = "/research/experiments",
}: ExperimentsPageProps) {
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
      header={<PageHeader action={<NewExperimentLink />} lede={list.lede} title={list.heading} />}
      toolbar={
        <ExperimentsToolbar
          filtersLabel={list.filtersLabel}
          searchText={list.searchText}
          onOpenFilters={list.openFilters}
          onSearch={list.search}
        />
      }
    >
      <DataTable
        columns={list.columns}
        getRowId={(experiment) => experiment.experiment_id}
        label="Experiments"
        view={list.view}
      />
      <DataTablePager page={list.page} pageSize={PAGE_SIZE} total={list.total} onPage={list.setPage} />
      <ExperimentFiltersDialog {...dialog} />
    </ListPage>
  );
}
