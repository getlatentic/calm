import { keepPreviousData, useQuery, type QueryKey } from "@tanstack/react-query";
import { useState } from "react";

import type { Page } from "./page";

/**
 * One page of a list from the API. The page goes back to the first whenever the filters
 * change, so a new filter never lands on a page past its end. The page on screen stays while
 * the next one loads.
 */
export function usePagedQuery<Row>({
  queryKey,
  filters,
  fetchPage,
  refetchInterval,
}: {
  queryKey: QueryKey;
  /** The filters the list is narrowed by; a change returns to page 1. */
  filters: readonly unknown[];
  fetchPage: (page: number) => Promise<Page<Row>>;
  refetchInterval?: number;
}) {
  const filterKey = JSON.stringify(filters);
  const [page, setPage] = useState(1);
  const [pageFilters, setPageFilters] = useState(filterKey);
  if (pageFilters !== filterKey) {
    setPageFilters(filterKey);
    setPage(1);
  }
  const query = useQuery({
    queryKey: [...queryKey, ...filters, page],
    queryFn: () => fetchPage(page),
    placeholderData: keepPreviousData,
    refetchInterval,
  });
  return { query, page, setPage };
}
