// @vitest-environment jsdom
import { act, renderHook } from "@testing-library/react";
import { expect, it, vi } from "vitest";

import { useConfirmation } from "./useConfirmation";

it("holds the item asked about and acts on it only when confirmed", () => {
  const onConfirm = vi.fn();
  const { result } = renderHook(() => useConfirmation<string>(onConfirm));

  act(() => result.current.ask("job-1"));
  expect(result.current.item).toBe("job-1");
  expect(onConfirm).not.toHaveBeenCalled();

  act(() => result.current.confirm());
  expect(onConfirm).toHaveBeenCalledWith("job-1");
  expect(result.current.item).toBeNull();
});

it("drops the item when dismissed", () => {
  const onConfirm = vi.fn();
  const { result } = renderHook(() => useConfirmation<string>(onConfirm));

  act(() => result.current.ask("job-1"));
  act(() => result.current.dismiss());

  expect(result.current.item).toBeNull();
  expect(onConfirm).not.toHaveBeenCalled();
});
