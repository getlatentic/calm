// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";

import { FocusChoiceDialog } from "./FocusChoiceDialog";

afterEach(cleanup);

function dialog() {
  const handlers = { onClose: vi.fn(), onCamera: vi.fn(), onRecorded: vi.fn(), onWithout: vi.fn() };
  render(<FocusChoiceDialog open {...handlers} />);
  return handlers;
}

it("starts on the live camera, and will not use it until the learner says they are an adult", () => {
  const handlers = dialog();
  expect(screen.getByTestId("focus-camera").getAttribute("aria-checked")).toBe("true");
  fireEvent.click(screen.getByTestId("focus-start"));
  expect(handlers.onCamera).not.toHaveBeenCalled();
  expect(screen.getByRole("alert").textContent).toContain("Tick this first");

  fireEvent.click(screen.getByTestId("focus-adult"));
  fireEvent.click(screen.getByTestId("focus-start"));
  expect(handlers.onCamera).toHaveBeenCalledOnce();
});

it("starts recorded gaze without asking about the camera", () => {
  const handlers = dialog();
  fireEvent.click(screen.getByTestId("focus-recorded"));
  expect(screen.queryByTestId("focus-adult")).toBeNull();
  fireEvent.click(screen.getByTestId("focus-start"));
  expect(handlers.onRecorded).toHaveBeenCalledOnce();
});

it("lets the learner study without focus support", () => {
  const handlers = dialog();
  fireEvent.click(screen.getByTestId("focus-without"));
  expect(handlers.onWithout).toHaveBeenCalledOnce();
});
