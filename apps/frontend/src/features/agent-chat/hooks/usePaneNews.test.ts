// @vitest-environment jsdom
import { renderHook } from "@testing-library/react";
import { expect, it } from "vitest";

import { type ChatLayoutView, type PaneStatus, usePaneNews } from "./usePaneNews";

const watch = (view: ChatLayoutView, status: PaneStatus) =>
  renderHook(({ v, s }) => usePaneNews(v, s), { initialProps: { v: view, s: status } });

it("marks the pane when it changes while the chat is in view", () => {
  const hook = watch("chat", null);
  hook.rerender({ v: "chat", s: "1 to read" });
  expect(hook.result.current).toBe(true);
});

it("takes the first status known as seen, so materials arriving on load are not news", () => {
  const hook = watch("chat", undefined);
  hook.rerender({ v: "chat", s: "1 to read" });
  expect(hook.result.current).toBe(false);
});

it("clears the mark once she looks at the pane", () => {
  const hook = watch("chat", null);
  hook.rerender({ v: "chat", s: "1 to read" });
  hook.rerender({ v: "pane", s: "1 to read" });
  hook.rerender({ v: "chat", s: "1 to read" });
  expect(hook.result.current).toBe(false);
});
