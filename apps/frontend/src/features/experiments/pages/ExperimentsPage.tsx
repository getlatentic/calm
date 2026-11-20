import { useState } from "react";

import { PAGE_SIZE } from "@/shared/api/page";
import { DataTable } from "@/shared/components/data-table/DataTable";
import { DataTablePager } from "@/shared/components/data-table/DataTablePager";
import { ListPage } from "@/shared/components/data-table/ListPage";
import { tableView } from "@/shared/components/data-table/tableView";
import { PageHeader } from "@/shared/components/layouts/PageHeader";
import { Button, buttonVariants } from "@/shared/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/shared/components/ui/dialog";
import { Input } from "@/shared/components/ui/input";
import { Link } from "@/shared/router";

import { ExperimentFilterBar } from "../components/ExperimentFilterBar";
import { experimentColumns } from "../components/experimentColumns";
import { useExperimentPage, useExperimentWorkspaces } from "../hooks/useExperiments";
import { activeExperimentFilterCount, type ExperimentFilters, type Hypothesis } from "../lib/experiments";

type ExperimentsPageProps = {
  title?: string;
  hypothesis?: Hypothesis;
  actionPathPrefix?: string;
};

const noFilters = (hypothesis?: Hypothesis): ExperimentFilters => ({
  schoolId: "",
  teacherWorkspaceId: "",
  experimentCode: "",
  query: "",
  hypothesis: hypothesis ?? "",
  status: "",
});

/** Every experiment, a page at a time, searchable and filterable; a hypothesis lane locks its hypothesis. */
export function ExperimentsPage({ title = "Experiments", hypothesis, actionPathPrefix = "/research/experiments" }: ExperimentsPageProps) {
  const [filters, setFilters] = useState(() => noFilters(hypothesis));
  const [filtersOpen, setFiltersOpen] = useState(false);
  const { query, page, setPage } = useExperimentPage(filters);
  const workspacesQuery = useExperimentWorkspaces();
  const total = query.data?.total ?? 0;
  const filterCount = activeExperimentFilterCount(filters, hypothesis);
  const view = tableView(
    { isLoading: query.isLoading, isError: query.isError, rows: query.data?.items },
    { empty: "No experiments match.", error: "The experiments did not load. Refresh to try again." },
  );

  return (
    <ListPage
      header={
        <PageHeader
          title={hypothesis ? `${title} · ${hypothesis}` : title}
          lede={`${total} ${total === 1 ? "experiment" : "experiments"}`}
          action={
            <Link href="/research/experiments/new" className={buttonVariants()}>
              New experiment
            </Link>
          }
        />
      }
      toolbar={
        <>
          <Input
            aria-label="Search experiments"
            value={filters.query ?? ""}
            onChange={(event) => setFilters({ ...filters, query: event.target.value })}
            placeholder="Search lesson, school, teacher…"
            className="h-8 max-w-sm"
          />
          <Button variant="outline" size="sm" onClick={() => setFiltersOpen(true)}>
            Filters{filterCount ? ` (${filterCount})` : ""}
          </Button>
        </>
      }
    >
      <DataTable
        label="Experiments"
        columns={experimentColumns((experiment) => `${actionPathPrefix}/${experiment.experiment_id}`)}
        view={view}
        getRowId={(experiment) => experiment.experiment_id}
      />
      <DataTablePager page={page} pageSize={PAGE_SIZE} total={total} onPage={setPage} />

      <Dialog open={filtersOpen} onOpenChange={setFiltersOpen}>
        <DialogContent className="sm:max-w-2xl">
          <DialogHeader>
            <DialogTitle>Filter experiments</DialogTitle>
          </DialogHeader>
          <ExperimentFilterBar
            filters={filters}
            onChange={setFilters}
            lockedHypothesis={hypothesis}
            onReset={() => setFilters(noFilters(hypothesis))}
            workspaces={workspacesQuery.data ?? []}
          />
        </DialogContent>
      </Dialog>
    </ListPage>
  );
}
