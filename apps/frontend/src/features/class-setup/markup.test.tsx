// @vitest-environment jsdom
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import type { ReactNode } from "react";
import { afterEach, expect, it, vi } from "vitest";

import { ClassSetupPage } from "./ClassSetupPage";

const state = vi.hoisted(() => ({
  mine: { data: undefined as unknown, isError: false },
  classes: [] as unknown[],
  curricula: [] as unknown[] | "fail",
}));
const api = vi.hoisted(() => ({ getCurricula: vi.fn(), addClass: vi.fn(), addSubject: vi.fn() }));
vi.mock("@/shared/router", () => ({ useRouter: () => ({ push: vi.fn(), replace: vi.fn() }) }));
vi.mock("@/features/teaching-workspace/context/TeachingWorkspaceContext", () => ({
  useTeachingWorkspace: () => ({ setWorkspace: vi.fn() }),
}));
vi.mock("@/features/workspaces/useWorkspaces", () => ({
  useMyWorkspaces: () => state.mine,
  useWorkspaceTeaching: () => ({ teaching: { classes: state.classes, can_change: true } }),
}));
vi.mock("./api", () => api);

afterEach(cleanup);

const wrapper = ({ children }: { children: ReactNode }) => (
  <QueryClientProvider client={new QueryClient()}>{children}</QueryClientProvider>
);
const strip = (html: string) => html.replace(/\s(id|aria-controls|aria-labelledby|for)="[^"]*"/g, "");

const MATHS = { course_id: "c-maths", name: "JSS1 Mathematics", terms: ["First Term", "Second Term"], grade_level_id: "g1" };
const GOLD = {
  class_id: "cl-gold",
  name: "JSS1 Gold",
  grade_level_id: "g1",
  subjects: [{ course_id: "c-maths", name: "JSS1 Mathematics", teachers: [] }],
};

async function show(ready: string | RegExp) {
  const view = render(<ClassSetupPage />, { wrapper });
  await screen.findByText(ready);
  return strip(view.container.innerHTML);
}

it("class setup states", async () => {
  const out: string[] = [];
  state.mine = { data: [{ id: "w", name: "x", role: "teacher" }], isError: false };
  api.getCurricula.mockResolvedValue([MATHS]);
  out.push(await show(/Ask your workspace/));
  cleanup();
  state.mine = { data: [{ id: "w", name: "x", role: "owner" }], isError: false };
  api.getCurricula.mockResolvedValue([]);
  out.push(await show(/No curriculum is ready/));
  cleanup();
  api.getCurricula.mockResolvedValue([MATHS]);
  state.classes = [];
  out.push(await show("Set up class"));
  cleanup();
  state.classes = [GOLD];
  out.push(await show("Set up class"));
  cleanup();
  const view = render(<ClassSetupPage />, { wrapper });
  await screen.findByText("Set up class");
  fireEvent.click(screen.getByRole("button", { name: "Second Term" }));
  out.push(strip(view.container.innerHTML));
  cleanup();
  state.mine = { data: undefined, isError: true };
  out.push(await show(/could not be loaded/));
  expect(out).toMatchSnapshot();
});
