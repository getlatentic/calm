// @vitest-environment jsdom
import { fireEvent, render, screen } from "@testing-library/react";
import { expect, it, vi } from "vitest";

import type { PlanDiff } from "../lib/planDiff";

import { AgentChangeBanner } from "./AgentChangeBanner";


const diff: PlanDiff = {
  overall: [],
  steps: [
    {
      stepId: "S3",
      title: "Use brackets",
      kind: "changed",
      changes: [
        { label: "Teacher", before: "Models it.", after: "Models it twice." },
      ],
    },
  ],
};

it("says how many steps changed", () => {
  render(
    <AgentChangeBanner
      diff={diff}
      isUndoing={false}
      number={2}
      onUndo={vi.fn()}
    />,
  );

  expect(screen.getByText(/Version 2 · 1 step changed/)).toBeTruthy();
});

it("shows the change beside the old words only when asked", () => {
  render(
    <AgentChangeBanner
      diff={diff}
      isUndoing={false}
      number={2}
      onUndo={vi.fn()}
    />,
  );
  expect(screen.queryByText("Models it twice.")).toBeNull();

  fireEvent.click(screen.getByRole("button", { name: "Compare" }));
  expect(screen.getByText("Models it twice.")).toBeTruthy();

  fireEvent.click(screen.getByRole("button", { name: "Hide" }));
  expect(screen.queryByText("Models it twice.")).toBeNull();
});

it("goes back when asked, and says when it could not", () => {
  const onUndo = vi.fn();
  render(
    <AgentChangeBanner
      diff={diff}
      error="Couldn't undo."
      isUndoing={false}
      number={2}
      onUndo={onUndo}
    />,
  );

  fireEvent.click(screen.getByRole("button", { name: "Undo" }));

  expect(onUndo).toHaveBeenCalledTimes(1);
  expect(screen.getByRole("alert").textContent).toBe("Couldn't undo.");
});
