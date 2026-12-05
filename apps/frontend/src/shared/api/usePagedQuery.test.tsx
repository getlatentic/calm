import type { ReactNode } from "react";

// @vitest-environment jsdom
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, renderHook, waitFor } from "@testing-library/react";
import { expect, it, vi } from "vitest";

import { usePagedQuery } from "./usePagedQuery";

it("asks the API for the page shown and returns to the first page when a filter changes", async () => {
  const fetchPage = vi.fn((page: number) => Promise.resolve({ items: [page], total: 120, page, page_size: 50 }));
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  const wrapper = ({ children }: { children: ReactNode }) => (
    <QueryClientProvider client={client}>{children}</QueryClientProvider>
  );
  const { result, rerender } = renderHook(
    ({ state }: { state: string }) => usePagedQuery({ queryKey: ["fruit"], filters: [state], fetchPage }),
    { wrapper, initialProps: { state: "all" } },
  );

  act(() => result.current.setPage(3));
  await waitFor(() => expect(result.current.query.data?.items).toEqual([3]));
  rerender({ state: "ripe" });

  expect(result.current.page).toBe(1);
  await waitFor(() => expect(fetchPage).toHaveBeenLastCalledWith(1));
});
