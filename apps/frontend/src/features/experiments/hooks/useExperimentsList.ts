import { useState } from "react";

import { tableView } from "@/shared/components/data-table/tableView";

import { experimentColumns } from "../components/experimentColumns";
import { blankExperimentFilters } from "../lib/blankExperimentFilters";
import { activeExperimentFilterCount, type Hypothesis } from "../lib/experiments";
import { experimentsPageView } from "../lib/experimentsPageView";
import { useExperimentPage, useExperimentWorkspaces } from "./useExperiments";

const MESSAGES = {
  empty: "No experiments match.",
  error: "The experiments did not load. Refresh to try again.",
};

type Source = {
  title: string;
  hypothesis: Hypothesis | undefined;
  actionPathPrefix: string;
};

/** The experiments list: one page of them, the search and filters that narrow it, and the filter dialog. */
export function useExperimentsList({ title, hypothesis, actionPathPrefix }: Source) {
  const [filters, setFilters] = useState(() => blankExperimentFilters(hypothesis));
  const [filtersOpen, setFiltersOpen] = useState(false);
  const { query, page, setPage } = useExperimentPage(filters);
  const workspaces = useExperimentWorkspaces().data ?? [];
  const total = query.data?.total ?? 0;
  const filterCount = activeExperimentFilterCount(filters, hypothesis);
  const heading = experimentsPageView({ title, hypothesis, total, filterCount });
  return {
    ...heading,
    filters,
    setFilters,
    filtersOpen,
    setFiltersOpen,
    openFilters: () => setFiltersOpen(true),
    resetFilters: () => setFilters(blankExperimentFilters(hypothesis)),
    searchText: filters.query ?? "",
    search: (text: string) => setFilters({ ...filters, query: text }),
    page,
    setPage,
    total,
    workspaces,
    columns: experimentColumns((experiment) => `${actionPathPrefix}/${experiment.experiment_id}`),
    view: tableView(
      { isLoading: query.isLoading, isError: query.isError, rows: query.data?.items },
      MESSAGES,
    ),
  };
}
