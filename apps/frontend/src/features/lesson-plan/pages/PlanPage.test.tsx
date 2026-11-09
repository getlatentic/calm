// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router";
import { afterEach, expect, it, vi } from "vitest";

import type { PlanGenerationResponse } from "../hooks/usePlanGenerator";
import { PlanPage } from "./PlanPage";

const generator = vi.hoisted(() => ({ planData: null as unknown, approve: vi.fn(), close: vi.fn() }));

vi.mock("../hooks/usePlanGenerator", () => ({
  usePlanGenerator: () => ({
    planData: generator.planData,
    approve: generator.approve,
    close: generator.close,
    isClosing: false,
    closeError: null,
    isApproving: false,
    isFetching: false,
    approveError: null,
  }),
}));
vi.mock("@/features/content-chat/ContentChat", () => ({
  ContentConversation: () => <p>The agent's chat</p>,
}));
vi.mock("../components/PlanHistory", () => ({ PlanHistory: () => null }));
vi.mock("../components/SessionPlanView", () => ({ SessionPlanView: () => <section data-testid="plan" /> }));

afterEach(() => {
  cleanup();
  generator.approve.mockClear();
  generator.close.mockClear();
});

const plan = (status: string, unmet: string[] = [], closed_reason: string | null = null) =>
  ({
    plan_id: "LP-1",
    version_id: "LPV-1",
    session_id: "S-1",
    version_status: status,
    approved_at: status === "approved" ? "2026-11-04T10:00:00Z" : null,
    unmet_requirements: unmet,
    closed_reason,
    session_plan: { subtopic: "Mixed fractions", week: 2, subject: "Mathematics", grade: "JSS1" },
  }) as unknown as PlanGenerationResponse;

const open = (planData: PlanGenerationResponse) => {
  generator.planData = planData;
  return render(
    <MemoryRouter>
      <PlanPage planId="LP-1" />
    </MemoryRouter>,
  );
};

it("puts the decision beside a plan waiting for approval, and approving asks for that version", () => {
  open(plan("draft"));

  expect(screen.getByRole("heading", { name: "Mixed fractions" })).toBeTruthy();
  expect(screen.getByText("Approve the plan?")).toBeTruthy();
  fireEvent.click(screen.getByRole("button", { name: "Approve" }));

  expect(generator.approve).toHaveBeenCalledWith("LPV-1");
});

it("lists what the plan failed to meet next to the decision", () => {
  open(plan("draft", ["A step has no activity."]));

  expect(screen.getByText("A step has no activity.")).toBeTruthy();
});

it("sends the teacher to the agent to ask for changes", () => {
  open(plan("draft"));

  fireEvent.click(screen.getByRole("button", { name: "Ask for changes" }));

  expect(screen.getByText("The agent's chat")).toBeTruthy();
});

it("says an approved plan is approved, points to the lesson, and opens on the agent", () => {
  open(plan("approved"));

  expect(screen.getByText(/Approved 2026-11-04/)).toBeTruthy();
  expect(screen.getByRole("link", { name: "Open lesson" }).getAttribute("href")).toBe("/research/teacher/lessons/S-1");
  expect(screen.getByText("The agent's chat")).toBeTruthy();
  expect(screen.queryByRole("button", { name: "Approve" })).toBeNull();
});

it("rejects a draft with the reason the teacher gives", () => {
  open(plan("draft"));

  fireEvent.click(screen.getByRole("button", { name: "Reject" }));
  fireEvent.change(screen.getByLabelText(/Why\?/), { target: { value: "Too much lecturing." } });
  fireEvent.click(screen.getAllByRole("button", { name: "Reject" })[0]);

  expect(generator.close).toHaveBeenCalledWith({ versionId: "LPV-1", reason: "Too much lecturing." });
});

it("offers to withdraw an approval, saying what stays as it is", () => {
  open(plan("approved"));

  fireEvent.click(screen.getByRole("button", { name: "Withdraw approval" }));

  expect(screen.getByText(/stay as they are/)).toBeTruthy();
  fireEvent.change(screen.getByLabelText(/Why\?/), { target: { value: "Wrong objective." } });
  fireEvent.click(screen.getAllByRole("button", { name: "Withdraw approval" })[0]);

  expect(generator.close).toHaveBeenCalledWith({ versionId: "LPV-1", reason: "Wrong objective." });
});

it("shows a closed plan with its reason and nothing to decide", () => {
  open(plan("withdrawn", [], "Wrong objective."));

  expect(screen.getByText(/Approval withdrawn: Wrong objective\./)).toBeTruthy();
  expect(screen.queryByRole("button", { name: "Approve" })).toBeNull();
  expect(screen.queryByRole("button", { name: "Withdraw approval" })).toBeNull();
});
