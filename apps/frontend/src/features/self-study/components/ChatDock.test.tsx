// @vitest-environment jsdom
import { createRef } from "react";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeAll, expect, it, vi } from "vitest";

import { ChatDock } from "./ChatDock";

const noop = () => {};

beforeAll(() => {
  globalThis.ResizeObserver ??= class {
    observe = noop;
    disconnect = noop;
    unobserve = noop;
  };
});
afterEach(cleanup);

function dock(open: boolean, waiting: boolean) {
  const onOpenChange = vi.fn();
  render(
    <ChatDock chat={{ open, waiting, onOpenChange }} refs={{ panel: createRef(), launcher: createRef() }} footer={null}>
      <p>Hello</p>
    </ChatDock>,
  );
  return onOpenChange;
}

it("stays a closed launcher until a check-in waits, then previews it", () => {
  dock(false, false);
  expect(screen.queryByTestId("checkin-peek")).toBeNull();
  expect(screen.getByTestId("chat-panel").hidden).toBe(true);
  cleanup();

  const onOpenChange = dock(false, true);
  expect(screen.getByTestId("chat-launcher").getAttribute("aria-label")).toContain("a check-in is waiting");
  fireEvent.click(screen.getByTestId("checkin-peek"));
  expect(onOpenChange).toHaveBeenCalledWith(true);
});

it("opens over the page and closes from its own button", () => {
  const onOpenChange = dock(true, true);
  expect(screen.getByTestId("chat-panel").hidden).toBe(false);
  expect(screen.queryByTestId("checkin-peek")).toBeNull();
  fireEvent.click(screen.getAllByLabelText("Close chat")[0]);
  expect(onOpenChange).toHaveBeenCalledWith(false);
});
