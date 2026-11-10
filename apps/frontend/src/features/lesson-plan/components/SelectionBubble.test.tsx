// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";

import { SelectionBubble } from "./SelectionBubble";

afterEach(cleanup);

const rect = { left: 40, bottom: 100 } as DOMRect;

it("offers to ask the agent, and to edit when the plan can be edited", () => {
  const onAsk = vi.fn();
  const onEdit = vi.fn();
  render(
    <SelectionBubble
      rect={rect}
      onAsk={onAsk}
      onEdit={onEdit}
      onDismiss={vi.fn()}
    />,
  );

  fireEvent.click(
    screen.getByRole("button", { name: "Ask the agent about this" }),
  );
  fireEvent.click(screen.getByRole("button", { name: "Edit this by hand" }));

  expect(onAsk).toHaveBeenCalledTimes(1);
  expect(onEdit).toHaveBeenCalledTimes(1);
});

it("offers no edit for a plan that cannot be edited", () => {
  render(<SelectionBubble rect={rect} onAsk={vi.fn()} onDismiss={vi.fn()} />);

  expect(
    screen.queryByRole("button", { name: "Edit this by hand" }),
  ).toBeNull();
});

it("goes away when the teacher clicks elsewhere or presses Escape, but not when they use it", () => {
  const onDismiss = vi.fn();
  render(<SelectionBubble rect={rect} onAsk={vi.fn()} onDismiss={onDismiss} />);

  fireEvent.mouseDown(
    screen.getByRole("button", { name: "Ask the agent about this" }),
  );
  expect(onDismiss).not.toHaveBeenCalled();

  fireEvent.mouseDown(document.body);
  fireEvent.keyDown(document, { key: "Escape" });
  expect(onDismiss).toHaveBeenCalledTimes(2);
});

it("sits just below the selected words", () => {
  render(<SelectionBubble rect={rect} onAsk={vi.fn()} onDismiss={vi.fn()} />);

  const style = screen.getByRole("toolbar").getAttribute("style") ?? "";
  expect(style).toContain("left: 40px");
  expect(style).toContain("top: 108px");
});
