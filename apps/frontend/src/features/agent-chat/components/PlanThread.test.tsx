// @vitest-environment jsdom
import { fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router";
import { afterEach, expect, it, vi } from "vitest";

import type { usePlanChat } from "../hooks/usePlanChat";

import { PlanPane } from "./PlanPane";
import { PlanComposer, PlanThread } from "./PlanThread";

const delivered = vi.hoisted(() => vi.fn());
vi.mock("@/features/mcp-app/viewMessage", () => ({ deliverComment: delivered }));
vi.mock("@/features/content-chat/LiveWork", () => ({
  Elapsed: () => <span>0:42</span>,
  WorkLog: () => <p>The agent's log</p>,
}));
vi.mock("@/features/content-chat/ContentChat", () => ({ ContentConversation: () => null }));
vi.mock("@/features/lesson-plan/components/PlanDocument", () => ({ PlanDocument: () => <p>The plan document</p> }));
vi.mock("@/features/lesson-plan/components/PlanWriting", () => ({ PlanWriting: () => <p>The plan filling in</p> }));

afterEach(() => {
  vi.clearAllMocks();
});

type Chat = ReturnType<typeof usePlanChat>;
const base = {
  lesson: { title: "Rounding to the nearest ten", week: 10 },
  askedText: "A lesson on rounding, about 40 minutes",
  phase: "writing",
  failure: null,
  reference: null,
  lines: [{ id: 1, kind: "tool", data: {} }],
  outline: null,
  progress: { done: 2, total: 4 },
  plan: null,
  approved: false,
  approve: vi.fn(),
  isApproving: false,
  startDraft: vi.fn(),
  stopDraft: vi.fn(),
  isStopping: false,
  held: [],
  hold: vi.fn(),
  unhold: vi.fn(),
  heldSent: vi.fn(),
  chatted: vi.fn(),
  isLoading: false,
} as unknown as Chat;

const show = (chat: Partial<Chat>) =>
  render(
    <MemoryRouter>
      <PlanThread chat={{ ...base, ...chat }} />
    </MemoryRouter>,
  );

const PLAN = {
  plan_id: "LP-1",
  version_id: "LPV-1",
  session_plan: {
    steps: [{ step_id: "s1", title: "Starter", duration_minutes: 40 }],
    lesson_plan_objectives: [{ objective_text: "Round" }],
  },
};

it("while writing: her words, the lesson understood, and how far the agent has come, its log folded", () => {
  show({});
  expect(screen.getByText("A lesson on rounding, about 40 minutes")).toBeTruthy();
  expect(screen.getByText(/I'll plan/).textContent).toContain(
    "Rounding to the nearest ten, Week 10 of your scheme of work.",
  );
  expect(screen.getByText("Writing the plan")).toBeTruthy();
  expect(screen.getByText("2 of 4 sections written")).toBeTruthy();
  expect(screen.queryByText("The agent's log")).toBeNull();
  fireEvent.click(screen.getByRole("button", { name: "Show details" }));
  expect(screen.getByText("The agent's log")).toBeTruthy();
});

it("when written beside the plan: what it holds and suggestions; Approve is not in the chat", () => {
  show({ phase: "done", plan: PLAN as never, wrote: true });
  expect(screen.getByText("The plan is ready: 1 objective, 1 step, 40 minutes.")).toBeTruthy();
  expect(screen.getByText("Draft · read it on the right, then approve")).toBeTruthy();
  expect(screen.queryByRole("button", { name: /Approve/ })).toBeNull();
  fireEvent.click(screen.getByRole("button", { name: "Add a group activity" }));
  expect(delivered).toHaveBeenCalledWith({ contentId: "LP-1", text: "Add a group activity", highlight: null });
});

it("the plan beside the chat is approved from its own header", () => {
  const approve = vi.fn();
  render(
    <MemoryRouter>
      <PlanPane chat={{ ...base, phase: "done", plan: PLAN as never, approve }} />
    </MemoryRouter>,
  );
  expect(screen.getByText("The plan document")).toBeTruthy();
  expect(screen.getByRole("link", { name: "Full page" }).getAttribute("href")).toBe("/app/lesson-plan/LP-1");
  fireEvent.click(screen.getByRole("button", { name: "Approve plan" }));
  expect(approve).toHaveBeenCalledWith("LPV-1");
});

it("a failed draft is one card: Try again, and the reason folded with its reference", () => {
  const startDraft = vi.fn();
  const view = show({
    phase: "failed",
    failure: new Error('{"detail":"PlanDraftError: The model stopped answering."}'),
    reference: "Ref JOB-1",
    startDraft,
  });
  expect(screen.getByRole("alert").textContent).toContain("Couldn't write the plan");
  expect(screen.getByText("No draft was saved.")).toBeTruthy();
  expect(screen.queryByText("The model stopped answering.")).toBeNull();
  fireEvent.click(screen.getByRole("button", { name: "Details" }));
  expect(screen.getByText("The model stopped answering.")).toBeTruthy();
  expect(screen.getByText("Ref JOB-1")).toBeTruthy();
  fireEvent.click(screen.getByRole("button", { name: "Try again" }));
  expect(startDraft).toHaveBeenCalled();

  view.unmount();
  show({ phase: "idle", askedText: null });
  expect(screen.getByText("Plan Rounding to the nearest ten")).toBeTruthy();
  expect(screen.getByRole("button", { name: "Write the plan" })).toBeTruthy();
});

it("a stopped draft is the same card, without a reason, and the plan pane says nothing was saved", () => {
  const startDraft = vi.fn();
  const view = show({ phase: "stopped", startDraft });
  expect(screen.getByRole("status").textContent).toContain("Stopped writing the plan");
  expect(screen.queryByRole("button", { name: "Details" })).toBeNull();
  fireEvent.click(screen.getByRole("button", { name: "Try again" }));
  expect(startDraft).toHaveBeenCalled();

  view.unmount();
  render(<PlanPane chat={{ ...base, phase: "stopped" }} />);
  expect(screen.getByText("No plan saved")).toBeTruthy();
});

it("while writing, the composer's round button stops it, and what she types is queued", () => {
  const stopDraft = vi.fn();
  const hold = vi.fn();
  render(<PlanComposer chat={{ ...base, stopDraft, hold }} />);
  expect(screen.queryByRole("button", { name: "Send" })).toBeNull();
  fireEvent.click(screen.getByRole("button", { name: "Stop" }));
  expect(stopDraft).toHaveBeenCalled();

  const box = screen.getByRole("textbox", { name: "Ask for a change" });
  fireEvent.change(box, { target: { value: "  Add a group activity " } });
  expect(screen.getByText("Will send when the plan is ready")).toBeTruthy();
  expect(screen.getByRole("button", { name: "Stop" })).toBeTruthy();
  fireEvent.keyDown(box, { key: "Enter" });
  expect(hold).toHaveBeenCalledWith("Add a group activity");
  expect((box as HTMLTextAreaElement).value).toBe("");
});

it("a queued message says when it goes, and she can take it back", () => {
  const unhold = vi.fn();
  show({ held: ["Add a group activity"], unhold });
  expect(screen.getByText("Add a group activity")).toBeTruthy();
  expect(screen.getByText(/Queued · sends when the plan is ready/)).toBeTruthy();
  fireEvent.click(screen.getByRole("button", { name: "Cancel" }));
  expect(unhold).toHaveBeenCalledWith(0);
});
