import type { Session } from "@calm/attention";

// @vitest-environment jsdom
import { renderHook } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";

import { IDLE_MS, useInteractionSignals } from "./useInteractionSignals";

beforeEach(() => vi.useFakeTimers());
afterEach(() => vi.useRealTimers());

function track(active = true) {
  const noted: [string, string][] = [];
  const session: Pick<Session, "noteInteraction"> = {
    noteInteraction: (type, detail) => {
      noted.push([type, detail]);
    },
  };
  const hook = renderHook(({ on }) => useInteractionSignals(session, on), { initialProps: { on: active } });
  return { noted, hook };
}

it("records leaving and returning to the window", () => {
  const { noted } = track();
  window.dispatchEvent(new Event("blur"));
  window.dispatchEvent(new Event("focus"));
  expect(noted).toEqual([
    ["window", "left"],
    ["window", "back"],
  ]);
});

it("records going idle after a quiet spell, and how long it lasted once input comes back", () => {
  const { noted } = track();
  vi.advanceTimersByTime(IDLE_MS);
  expect(noted).toEqual([["idle", "start"]]);
  vi.advanceTimersByTime(5_000);
  window.dispatchEvent(new Event("keydown"));
  expect(noted[1]).toEqual(["idle", `end:${IDLE_MS + 5_000}ms`]);
});

it("records nothing once the lesson is not running", () => {
  const { noted, hook } = track();
  hook.rerender({ on: false });
  window.dispatchEvent(new Event("blur"));
  vi.advanceTimersByTime(IDLE_MS * 2);
  expect(noted).toEqual([]);
});

it("records each scroll once it settles, with how far it went", () => {
  const { noted } = track();
  const pane = document.createElement("div");
  document.body.append(pane);
  pane.dispatchEvent(new Event("scroll"));
  pane.scrollTop = 120;
  pane.dispatchEvent(new Event("scroll"));
  pane.scrollTop = 300;
  pane.dispatchEvent(new Event("scroll"));
  vi.advanceTimersByTime(500);
  expect(noted).toEqual([["scroll", "300px"]]);
  pane.remove();
});
