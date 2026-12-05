// @vitest-environment jsdom
import { fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router";
import { afterEach, expect, it, vi } from "vitest";

import type { useMaterialChat } from "../hooks/useMaterialChat";

import { MaterialPane } from "./MaterialPane";
import { MaterialComposer, MaterialThread } from "./MaterialThread";

vi.mock("@/features/content-chat/LiveWork", () => ({ Elapsed: () => <span>0:10</span>, WorkLog: () => null }));
vi.mock("@/features/content-chat/ContentChat", () => ({ ContentConversation: () => null }));
vi.mock("@/features/content/components/ContentView", () => ({ ContentView: () => <p>The slides</p> }));

afterEach(() => {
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
  reference: null,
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
  unhold: vi.fn(),
  heldSent: vi.fn(),
  chatted: vi.fn(),
  isLoading: false,
} as unknown as Chat;

const show = (chat: Partial<Chat>) =>
  render(
    <MemoryRouter>
      <MaterialThread chat={{ ...base, ...chat }} />
    </MemoryRouter>,
  );

it("without an approved plan, one card says what comes first and leads to the plan; no composer", () => {
  const view = show({ hasPlan: false });
  expect(screen.getByText("Approve the lesson plan first")).toBeTruthy();
  expect(screen.getByText("The slides use the approved lesson plan for Adding fractions.")).toBeTruthy();
  expect(screen.getByRole("link", { name: "Review lesson plan" }).getAttribute("href")).toBe("/app/lessons/L-1/chat");
  expect(screen.queryByRole("button", { name: "Make the slides" })).toBeNull();

  view.unmount();
  const utils = render(<MaterialComposer chat={{ ...base, hasPlan: false }} />);
  expect(utils.container.innerHTML).toBe("");
});

it("with one, it offers to make it, and while it is made the composer stops it", () => {
  const start = vi.fn();
  const view = show({ start });
  expect(screen.getByText(/I'll make the slides for/)).toBeTruthy();
  fireEvent.click(screen.getByRole("button", { name: "Make the slides" }));
  expect(start).toHaveBeenCalled();

  view.unmount();
  const utils = show({ phase: "writing" });
  expect(screen.getByText("Making the slides")).toBeTruthy();

  utils.unmount();
  const stop = vi.fn();
  render(<MaterialComposer chat={{ ...base, phase: "writing", stop }} />);
  fireEvent.click(screen.getByRole("button", { name: "Stop" }));
  expect(stop).toHaveBeenCalled();
});

it("once made: the card says where to read it, and it is approved from the pane's header", () => {
  const view = show({ phase: "done", made: { id: "C-1", read_only: false } as never, wrote: true });
  expect(screen.getByText("Made the slides")).toBeTruthy();
  expect(screen.queryByRole("button", { name: /Approve/ })).toBeNull();

  view.unmount();
  const approve = vi.fn();
  render(
    <MemoryRouter>
      <MaterialPane
        chat={{ ...base, phase: "done", made: { id: "C-1", read_only: false }, item: {}, approve } as unknown as Chat}
      />
    </MemoryRouter>,
  );
  expect(screen.getByText("The slides")).toBeTruthy();
  expect(screen.getByRole("link", { name: "Full page" }).getAttribute("href")).toBe("/app/content/C-1");
  fireEvent.click(screen.getByRole("button", { name: "Approve slides" }));
  expect(approve).toHaveBeenCalled();
});
