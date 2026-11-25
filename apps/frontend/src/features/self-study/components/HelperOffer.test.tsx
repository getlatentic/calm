// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";

import { HelperOffer } from "./HelperOffer";

afterEach(cleanup);

function offer(guided: boolean) {
  const handlers = { onRecordedGaze: vi.fn(), onCamera: vi.fn(), onDecline: vi.fn() };
  render(<HelperOffer guided={guided} {...handlers} />);
  return handlers;
}

it.each([true, false])("offers the camera, guided or not (guided: %s)", (guided) => {
  const { onCamera, onRecordedGaze } = offer(guided);
  fireEvent.click(screen.getByText("Use my camera"));
  expect(onCamera).toHaveBeenCalledOnce();
  expect(onRecordedGaze).not.toHaveBeenCalled();
  expect(screen.getByText("Recorded gaze keeps your camera off. Camera use is for adults.")).toBeTruthy();
});

it("leads the guided demo with recorded gaze", () => {
  const { onRecordedGaze } = offer(true);
  fireEvent.click(screen.getByTestId("start-recorded-gaze"));
  expect(screen.getByTestId("start-recorded-gaze").textContent).toBe("Start with recorded gaze");
  expect(onRecordedGaze).toHaveBeenCalledOnce();
});
