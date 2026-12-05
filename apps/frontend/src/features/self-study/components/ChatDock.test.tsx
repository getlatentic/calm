import { fireEvent, render, screen } from "@testing-library/react";
// @vitest-environment jsdom
import { createRef } from "react";
import { beforeAll, expect, it, vi } from "vitest";

import { ChatDock } from "./ChatDock";

const noop = () => {};

beforeAll(() => {
  vi.stubGlobal(
    "ResizeObserver",
    class {
      disconnect = noop;
      observe = noop;
      unobserve = noop;
    },
  );
});

function dock(open: boolean, waiting: boolean) {
  const onOpenChange = vi.fn();
  const view = render(
    <ChatDock chat={{ open, waiting, onOpenChange }} footer={null} refs={{ panel: createRef(), launcher: createRef() }}>
      <p>Hello</p>
    </ChatDock>,
  );
  return { onOpenChange, unmount: view.unmount };
}

it("stays a closed launcher until a check-in waits, then previews it", () => {
  const closed = dock(false, false);
  expect(screen.queryByTestId("checkin-peek")).toBeNull();
  expect(screen.getByTestId("chat-panel").hidden).toBe(true);
  closed.unmount();

  const { onOpenChange } = dock(false, true);
  expect(screen.getByTestId("chat-launcher").getAttribute("aria-label")).toContain("a check-in is waiting");
  fireEvent.click(screen.getByTestId("checkin-peek"));
  expect(onOpenChange).toHaveBeenCalledWith(true);
});

it("opens over the page and closes from its own button", () => {
  const { onOpenChange } = dock(true, true);
  expect(screen.getByTestId("chat-panel").hidden).toBe(false);
  expect(screen.queryByTestId("checkin-peek")).toBeNull();
  fireEvent.click(screen.getAllByLabelText("Close chat")[0]);
  expect(onOpenChange).toHaveBeenCalledWith(false);
});
