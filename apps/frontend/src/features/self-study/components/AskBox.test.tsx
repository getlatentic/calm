// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";

import { AskBox } from "./AskBox";

afterEach(cleanup);

it("sends on Enter, then clears the box for the next message", async () => {
  const onSend = vi.fn();
  render(<AskBox placeholder="Ask" onSend={onSend} />);
  const box = screen.getByPlaceholderText("Ask") as HTMLTextAreaElement;

  fireEvent.change(box, { target: { value: "  volume of a cylinder " } });
  fireEvent.keyDown(box, { key: "Enter" });
  await waitFor(() => expect(onSend).toHaveBeenCalledWith("volume of a cylinder"));
  await waitFor(() => expect(box.value).toBe(""));

  fireEvent.change(box, { target: { value: "fractions" } });
  fireEvent.keyDown(box, { key: "Enter" });
  await waitFor(() => expect(onSend).toHaveBeenLastCalledWith("fractions"));
  expect(onSend).toHaveBeenCalledTimes(2);
});

it("does not send a blank message", async () => {
  const onSend = vi.fn();
  render(<AskBox placeholder="Ask" onSend={onSend} />);
  fireEvent.change(screen.getByPlaceholderText("Ask"), { target: { value: "   " } });
  fireEvent.keyDown(screen.getByPlaceholderText("Ask"), { key: "Enter" });
  await new Promise((resolve) => setTimeout(resolve, 20));
  expect(onSend).not.toHaveBeenCalled();
});

it("sends nothing while it is disabled", () => {
  const onSend = vi.fn();
  render(<AskBox placeholder="Ask" disabled onSend={onSend} />);
  const box = screen.getByPlaceholderText("Ask") as HTMLTextAreaElement;
  expect(box.disabled).toBe(true);
  fireEvent.change(box, { target: { value: "fractions" } });
  fireEvent.keyDown(box, { key: "Enter" });
  expect(onSend).not.toHaveBeenCalled();
});
