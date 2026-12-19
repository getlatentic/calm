// @vitest-environment jsdom
import { fireEvent, render, screen } from "@testing-library/react";
import { expect, it, vi } from "vitest";

import { GroupSwitch } from "./GroupSwitch";

const options = [
  { label: "Chats", value: "chats" },
  { label: "Lessons", value: "lessons" },
];

it("marks the chosen listing and reports another when it is pressed", () => {
  const onChange = vi.fn();
  render(<GroupSwitch switcher={{ label: "List", options, value: "chats", onChange }} />);
  expect(screen.getByRole("button", { name: "Chats" }).getAttribute("aria-pressed")).toBe("true");
  fireEvent.click(screen.getByRole("button", { name: "Lessons" }));
  expect(onChange).toHaveBeenCalledWith("lessons");
});

it("does not report the chosen listing being pressed again as no choice", () => {
  const onChange = vi.fn();
  render(<GroupSwitch switcher={{ label: "List", options, value: "chats", onChange }} />);
  fireEvent.click(screen.getByRole("button", { name: "Chats" }));
  expect(onChange).not.toHaveBeenCalled();
});
