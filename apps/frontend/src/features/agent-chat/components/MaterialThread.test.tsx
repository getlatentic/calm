// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router";
import { afterEach, expect, it, vi } from "vitest";

import type { useMaterialChat } from "../hooks/useMaterialChat";
import { MaterialComposer, MaterialThread } from "./MaterialThread";

vi.mock("@/features/content-chat/LiveWork", () => ({ LiveThread: () => <p>The agent at work</p> }));
vi.mock("@/features/content-chat/ContentChat", () => ({ ContentConversation: () => null }));

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

type Chat = ReturnType<typeof useMaterialChat>;
const base = {
  lessonPeriodId: "L-1",
  lesson: { title: "Adding fractions", week: 3 },
  label: "Slides",
  askedText: null,
  hasPlan: true,
  phase: "idle",
  failure: null,
  lines: [],
  made: null,
  item: null,
  wrote: false,
  approved: false,
  approve: vi.fn(),
  isApproving: false,
  start: vi.fn(),
  stop: vi.fn(),
  isStopping: false,
  held: [],
  hold: vi.fn(),
  heldSent: vi.fn(),
  chatted: vi.fn(),
  isLoading: false,
} as unknown as Chat;

const show = (chat: Partial<Chat>) =>
  render(
    <MemoryRouter>
      <MaterialThread chat={{ ...base, ...chat } as Chat} />
    </MemoryRouter>,
  );

it("without an approved plan, it says so and leads to the plan's chat", () => {
  show({ hasPlan: false });
  expect(screen.getByText(/I can make the slides once/).textContent).toContain("Adding fractions, Week 3 has an approved plan.");
  expect(screen.getByRole("link", { name: "Go to the plan" }).getAttribute("href")).toBe("/app/lessons/L-1/chat");
  expect(screen.queryByRole("button", { name: "Make the slides" })).toBeNull();
});

it("with one, it offers to make it, and while it is made she can stop it", () => {
  const start = vi.fn();
  show({ start });
  expect(screen.getByText(/I'll make the slides for/)).toBeTruthy();
  fireEvent.click(screen.getByRole("button", { name: "Make the slides" }));
  expect(start).toHaveBeenCalled();

  cleanup();
  const stop = vi.fn();
  render(<MaterialComposer chat={{ ...base, phase: "writing", stop } as Chat} />);
  fireEvent.click(screen.getByRole("button", { name: "Stop" }));
  expect(stop).toHaveBeenCalled();
});

it("once made: open it or approve it", () => {
  const approve = vi.fn();
  show({ phase: "done", made: { id: "C-1", read_only: false } as never, wrote: true, approve });
  expect(screen.getByText("Made the slides")).toBeTruthy();
  expect(screen.getByRole("link", { name: "Open" }).getAttribute("href")).toBe("/app/content/C-1");
  fireEvent.click(screen.getByRole("button", { name: "Approve" }));
  expect(approve).toHaveBeenCalled();
});
