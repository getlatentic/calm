// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router";
import { afterEach, expect, it, vi } from "vitest";

import type { usePlanChat } from "../hooks/usePlanChat";
import { PlanComposer, PlanThread } from "./PlanThread";

const delivered = vi.hoisted(() => vi.fn());
vi.mock("@/features/mcp-app/viewMessage", () => ({ deliverComment: delivered }));
vi.mock("@/features/content-chat/LiveWork", () => ({ LiveThread: () => <p>The agent at work</p> }));
vi.mock("@/features/content-chat/ContentChat", () => ({ ContentConversation: () => null }));

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

type Chat = ReturnType<typeof usePlanChat>;
const base: Chat = {
  lesson: { title: "Rounding to the nearest ten", week: 10 },
  askedText: "A lesson on rounding, about 40 minutes",
  phase: "writing",
  failure: null,
  lines: [],
  outline: null,
  plan: null,
  approved: false,
  approve: vi.fn(),
  isApproving: false,
  startDraft: vi.fn(),
  stopDraft: vi.fn(),
  isStopping: false,
  held: [],
  hold: vi.fn(),
  heldSent: vi.fn(),
  isLoading: false,
} as unknown as Chat;

const show = (chat: Partial<Chat>) =>
  render(
    <MemoryRouter>
      <PlanThread chat={{ ...base, ...chat } as Chat} />
    </MemoryRouter>,
  );

const PLAN = {
  plan_id: "LP-1",
  version_id: "LPV-1",
  session_plan: { steps: [{ step_id: "s1", title: "Starter", duration_minutes: 40 }], lesson_plan_objectives: [{ objective_text: "Round" }] },
};

it("while writing: her words, the lesson it understood, and the agent at work", () => {
  show({});
  expect(screen.getByText("A lesson on rounding, about 40 minutes")).toBeTruthy();
  expect(screen.getByText(/I'll plan/).textContent).toContain("Rounding to the nearest ten, Week 10 of your scheme of work.");
  expect(screen.getByRole("link", { name: "Choose another" })).toBeTruthy();
  expect(screen.getByText("The agent at work")).toBeTruthy();
});

it("when written: what the plan holds, approve it, and a suggestion goes to the plan's chat", () => {
  const approve = vi.fn();
  show({ phase: "done", plan: PLAN as never, approve, wrote: true });

  expect(screen.getByText(/The plan is ready for you to read: 1 objective, 1 step, 40 minutes/)).toBeTruthy();
  expect(screen.getByRole("link", { name: "Open" }).getAttribute("href")).toBe("/app/lesson-plan/LP-1");
  fireEvent.click(screen.getByRole("button", { name: "Approve" }));
  expect(approve).toHaveBeenCalledWith("LPV-1");
  fireEvent.click(screen.getByRole("button", { name: "Add a group activity" }));
  expect(delivered).toHaveBeenCalledWith({ contentId: "LP-1", text: "Add a group activity", highlight: null });
});

it("a plan already there is spoken of as it is, not as just written", () => {
  show({ phase: "done", plan: PLAN as never, wrote: false });
  expect(screen.queryByText("Wrote the plan")).toBeNull();
  expect(screen.getByText(/^It has 1 objective, 1 step, 40 minutes/)).toBeTruthy();
});

it("a failed draft says so and offers another go; with nothing asked, it offers to write", () => {
  const startDraft = vi.fn();
  show({ phase: "failed", failure: new Error('{"detail":"The model stopped answering."}'), startDraft });
  expect(screen.getByText("I couldn't finish the plan, and nothing was saved.")).toBeTruthy();
  expect(screen.getByText("Details")).toBeTruthy();
  expect(screen.getByText("The model stopped answering.")).toBeTruthy();
  fireEvent.click(screen.getByRole("button", { name: "Try again" }));
  expect(startDraft).toHaveBeenCalled();

  cleanup();
  show({ phase: "idle", askedText: null });
  expect(screen.getByText("Plan Rounding to the nearest ten")).toBeTruthy();
  expect(screen.getByRole("button", { name: "Write the plan" })).toBeTruthy();
});

it("while writing she can stop it; once stopped, nothing is saved and it offers to write again", () => {
  const stopDraft = vi.fn();
  show({ stopDraft });
  fireEvent.click(screen.getByRole("button", { name: "Stop" }));
  expect(stopDraft).toHaveBeenCalled();

  cleanup();
  const startDraft = vi.fn();
  show({ phase: "stopped", startDraft });
  expect(screen.getByText("Stopped. Nothing was saved.")).toBeTruthy();
  fireEvent.click(screen.getByRole("button", { name: "Write the plan" }));
  expect(startDraft).toHaveBeenCalled();
});

it("what she types while it writes is held, shown, and said to go once the plan is written", () => {
  const hold = vi.fn();
  render(<PlanComposer chat={{ ...base, hold } as Chat} />);
  const box = screen.getByRole("textbox", { name: "Ask for a change" });
  fireEvent.change(box, { target: { value: "  Add a group activity " } });
  fireEvent.keyDown(box, { key: "Enter" });
  expect(hold).toHaveBeenCalledWith("Add a group activity");
  expect((box as HTMLTextAreaElement).value).toBe("");

  cleanup();
  show({ held: ["Add a group activity"] });
  expect(screen.getByText("Add a group activity")).toBeTruthy();
  expect(screen.getByText("Sent once the plan is written")).toBeTruthy();
});
