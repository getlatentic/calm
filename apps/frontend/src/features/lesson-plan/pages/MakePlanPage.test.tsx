// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router";
import { afterEach, expect, it, vi } from "vitest";

import { MakePlanPage } from "./MakePlanPage";

const state = vi.hoisted(() => ({
  push: vi.fn(),
  replace: vi.fn(),
  draft: {
    job: null as null | {
      state: string;
      result: Record<string, unknown> | null;
    },
    running: false,
  },
}));

vi.mock("@/shared/hooks/useFollowJob", () => ({
  useFollowJob: () => state.draft,
}));

vi.mock("../hooks/useDraftingProgress", () => ({
  useDraftingProgress: () => ({ lines: [], outline: null }),
}));
vi.mock("@/features/lesson-home/hooks/useLessonHome", () => ({
  useLessonHome: () => ({ lesson: { title: "Quantitative reasoning" } }),
}));
vi.mock("@/features/lesson-home/components/LessonConversations", () => ({
  LessonConversations: () => <p>Conversations</p>,
}));
vi.mock("@/shared/router", async (original) => ({
  ...(await original<typeof import("@/shared/router")>()),
  useRouter: () => ({ replace: state.replace, push: state.push }),
}));

afterEach(() => {
  cleanup();
  state.push.mockReset();
  state.replace.mockReset();
  state.draft = { job: null, running: false };
});

const open = (address = "/app/lessons/P-1/plan/new") =>
  render(
    <MemoryRouter initialEntries={[address]}>
      <MakePlanPage lessonPeriodId="P-1" />
    </MemoryRouter>,
  );

it("offers the four ways to make the plan, each under the lesson", () => {
  open();

  expect(screen.getByRole("button", { name: "Generate" })).toBeTruthy();
  const hrefOf = (name: string) =>
    screen.getByRole("link", { name }).getAttribute("href");
  expect(hrefOf("Import")).toBe("/app/lessons/P-1/plan/import");
  expect(hrefOf("Write")).toBe("/app/lessons/P-1/plan/write");
  expect(hrefOf("Choose")).toBe("/app/lessons/P-1/reuse-plan");
});

it("has the agent write the plan in the lesson's chat", () => {
  open();

  fireEvent.click(screen.getByRole("button", { name: "Generate" }));

  expect(state.push).toHaveBeenCalledWith(
    "/app/lessons/P-1/chats?ask=Make%20the%20lesson%20plan.",
  );
});

it("opened plainly, waits for the teacher to choose", () => {
  open();
  expect(state.push).not.toHaveBeenCalled();
});

it("shows a draft already running for the lesson, as when the page is reloaded mid-draft", () => {
  state.draft = { job: { state: "running", result: null }, running: true };
  open();

  expect(screen.queryByRole("button", { name: "Generate" })).toBeNull();
  expect(screen.getByText("Quantitative reasoning")).toBeTruthy();
  expect(state.push).not.toHaveBeenCalled();
});
