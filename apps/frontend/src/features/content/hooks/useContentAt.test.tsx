import type { ReactNode } from "react";

// @vitest-environment jsdom
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { renderHook, waitFor } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import { useContentAt } from "./useContentAt";

const state = vi.hoisted(() => ({ item: undefined as unknown, body: vi.fn() }));

vi.mock("./useContent", () => ({
  useContent: () => ({ data: state.item, isLoading: false }),
}));
vi.mock("../api/versionBody", () => ({
  versionBodyKey: (id: string, n: number) => ["body", id, n],
  getVersionBody: (id: string, n: number): unknown => state.body(id, n),
}));

const wrapper = ({ children }: { children: ReactNode }) => (
  <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
    {children}
  </QueryClientProvider>
);

const deck = { id: "AT-1", type: "slide-deck", version: 3, content: { slides: "newest" } };

describe("useContentAt", () => {
  it("is the item itself at its newest version", () => {
    state.item = deck;
    const { result } = renderHook(() => useContentAt("AT-1", 3), { wrapper });
    expect(result.current.item).toBe(deck);
    expect(state.body).not.toHaveBeenCalled();
  });

  it("is the item with an earlier version's body", async () => {
    state.item = deck;
    state.body.mockResolvedValue({ number: 1, content: { slides: "first" } });
    const { result } = renderHook(() => useContentAt("AT-1", 1), { wrapper });

    expect(result.current.item).toBeNull();
    await waitFor(() => expect(result.current.item).toEqual({ ...deck, version: 1, content: { slides: "first" } }));
  });

  it("is the newest when no version is given", () => {
    state.item = deck;
    const { result } = renderHook(() => useContentAt("AT-1", null), { wrapper });
    expect(result.current.item).toBe(deck);
  });

  it("is a class test as it is, whatever version is asked for", () => {
    const test = { ...deck, type: "class-test" };
    state.item = test;
    state.body.mockClear();
    const { result } = renderHook(() => useContentAt("AT-1", 1), { wrapper });
    expect(result.current.item).toBe(test);
    expect(state.body).not.toHaveBeenCalled();
  });
});
