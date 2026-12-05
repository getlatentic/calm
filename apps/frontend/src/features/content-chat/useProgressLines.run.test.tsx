// @vitest-environment jsdom
import { act, renderHook } from "@testing-library/react";
import { beforeEach, expect, it, vi } from "vitest";

import { useProgressLines } from "./useProgressLines";

const api = vi.hoisted(() => ({ apiFetch: vi.fn() }));
vi.mock("@/shared/api/client", () => api);

const line = (id: number) => ({ id, kind: "tool", data: { tool: "add_part" } });

beforeEach(() => api.apiFetch.mockReset());

it("shows nothing of the run before while the next one starts, and keeps a stopped run's lines", async () => {
  api.apiFetch.mockResolvedValueOnce({ lines: [line(1), line(2)], next: 2 });
  const { result, rerender } = renderHook(
    ({ running, keep }) => useProgressLines("/progress", { a: "1" }, running, keep),
    { initialProps: { running: true, keep: false } },
  );
  await act(() => Promise.resolve());
  expect(result.current.map((l) => l.id)).toEqual([1, 2]);

  rerender({ running: false, keep: true });
  await act(() => Promise.resolve());
  expect(result.current.map((l) => l.id)).toEqual([1, 2]);

  api.apiFetch.mockReturnValueOnce(
    new Promise<void>(() => {
      // Never settles: the read is still under way
    }),
  );
  rerender({ running: true, keep: false });
  expect(result.current).toEqual([]);
});
