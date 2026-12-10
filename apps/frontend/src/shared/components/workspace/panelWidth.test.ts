// @vitest-environment jsdom
import { act, renderHook } from "@testing-library/react";
import { beforeEach, expect, it } from "vitest";

import { clampWidth, RIGHT_PANEL, useStoredWidth } from "./panelWidth";

beforeEach(() => window.localStorage.clear());

it("keeps the width between the narrowest and widest a panel can be", () => {
  expect(clampWidth(RIGHT_PANEL, 10)).toBe(RIGHT_PANEL.min);
  expect(clampWidth(RIGHT_PANEL, 5000)).toBe(RIGHT_PANEL.max);
  expect(clampWidth(RIGHT_PANEL, 400.4)).toBe(400);
});

it("starts at the default and remembers a change", () => {
  const first = renderHook(() => useStoredWidth(RIGHT_PANEL));
  expect(first.result.current[0]).toBe(RIGHT_PANEL.initial);

  act(() => first.result.current[1](480));
  expect(first.result.current[0]).toBe(480);

  const later = renderHook(() => useStoredWidth(RIGHT_PANEL));
  expect(later.result.current[0]).toBe(480);
});

it("ignores a remembered width that is not a number", () => {
  window.localStorage.setItem("right-panel-width", "wide");

  const { result } = renderHook(() => useStoredWidth(RIGHT_PANEL));

  expect(result.current[0]).toBe(RIGHT_PANEL.initial);
});
