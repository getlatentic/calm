// @vitest-environment jsdom
import { act, renderHook } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";

import { useSettledText } from "./useSettledText";

const advance = (ms: number) => {
  act(() => {
    vi.advanceTimersByTime(ms);
  });
};

beforeEach(() => vi.useFakeTimers());
afterEach(() => vi.useRealTimers());

it("holds the first text for the hold time before a new one replaces it", () => {
  const { result, rerender } = renderHook(({ text }) => useSettledText(text, { holdMs: 1000, settleMs: 0 }, true), {
    initialProps: { text: "" },
  });
  rerender({ text: "Writing a part…" });
  advance(0);
  advance(400);
  rerender({ text: "Thinking…" });

  expect(result.current).toBe("Writing a part…");
  advance(599);
  expect(result.current).toBe("Writing a part…");
  advance(1);
  expect(result.current).toBe("Thinking…");
});

it("shows a change at once when the text has been up for the hold time already", () => {
  const { result, rerender } = renderHook(({ text }) => useSettledText(text, { holdMs: 1000, settleMs: 0 }, true), {
    initialProps: { text: "" },
  });
  rerender({ text: "Thinking…" });
  advance(1500);
  rerender({ text: "Saving the draft…" });
  advance(0);

  expect(result.current).toBe("Saving the draft…");
});

it("skips the texts that came and went while it waited", () => {
  const { result, rerender } = renderHook(({ text }) => useSettledText(text, { holdMs: 1000, settleMs: 0 }, true), {
    initialProps: { text: "" },
  });
  rerender({ text: "A" });
  advance(0);
  rerender({ text: "B" });
  advance(300);
  rerender({ text: "C" });
  advance(700);

  expect(result.current).toBe("C");
});

it("follows the text at once while not active, so the next run starts on its own text", () => {
  const { result, rerender } = renderHook(
    ({ text, active }) => useSettledText(text, { holdMs: 1000, settleMs: 0 }, active),
    {
      initialProps: { text: "", active: true },
    },
  );
  rerender({ text: "Saving the draft…", active: true });
  advance(0);
  advance(300);
  rerender({ text: "Thinking…", active: false });
  advance(0);

  expect(result.current).toBe("Thinking…");

  rerender({ text: "Writing a part…", active: true });
  advance(0);

  expect(result.current).toBe("Writing a part…");
});

it("shows a new text only once it has been the latest for the settle time, so a brief one never shows", () => {
  const { result, rerender } = renderHook(({ text }) => useSettledText(text, { holdMs: 0, settleMs: 1000 }, true), {
    initialProps: { text: "" },
  });
  rerender({ text: "Writing a part" });
  advance(0);
  advance(3000);
  rerender({ text: "Thinking" });
  advance(600);
  rerender({ text: "Saving the draft" });
  advance(600);

  expect(result.current).toBe("Writing a part");
  advance(400);
  expect(result.current).toBe("Saving the draft");
});
