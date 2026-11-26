// @vitest-environment jsdom
import { act, cleanup, renderHook } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";

import { useNoteInView } from "./useNoteInView";

type Watch = { callback: IntersectionObserverCallback; disconnected: boolean };
let watches: Watch[] = [];

/** Reports the note entering the screen to every observer still watching it. */
function noteEntersScreen() {
  for (const watch of watches.filter((w) => !w.disconnected)) {
    watch.callback([{ isIntersecting: true } as IntersectionObserverEntry], {} as IntersectionObserver);
  }
}

beforeEach(() => {
  watches = [];
  vi.stubGlobal(
    "IntersectionObserver",
    class {
      private readonly watch: Watch;
      constructor(callback: IntersectionObserverCallback) {
        this.watch = { callback, disconnected: false };
        watches.push(this.watch);
      }
      observe() {}
      disconnect() {
        this.watch.disconnected = true;
      }
    },
  );
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

function setUp(noteTop: number) {
  const start = vi.fn();
  const note = document.createElement("div");
  note.getBoundingClientRect = () => ({ top: noteTop, bottom: noteTop + 600, height: 600, left: 0, right: 375, width: 375, x: 0, y: noteTop, toJSON: () => ({}) });
  note.scrollIntoView = vi.fn();
  const { result } = renderHook(() => useNoteInView({ current: note }));
  return { start, note, handle: result };
}

it("starts at once when the note is already on screen", () => {
  const { start, note, handle } = setUp(100);
  handle.current!.whenInView(start);
  expect(start).toHaveBeenCalledOnce();
  expect(note.scrollIntoView).not.toHaveBeenCalled();
});

it("on a narrow screen, brings the note into view first and starts only once it is there", () => {
  const { start, note, handle } = setUp(2000);
  handle.current!.whenInView(start);
  expect(note.scrollIntoView).toHaveBeenCalled();
  expect(start).not.toHaveBeenCalled();
  act(() => noteEntersScreen());
  expect(start).toHaveBeenCalledOnce();
});

it("counts the note as seen once it has been on screen", () => {
  const { handle } = setUp(2000);
  expect(handle.current!.seen).toBe(false);
  act(() => noteEntersScreen());
  expect(handle.current!.seen).toBe(true);
});
