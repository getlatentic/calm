import type { ReactNode } from "react";

// @vitest-environment jsdom
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { fireEvent, render, screen } from "@testing-library/react";
import { expect, it, vi } from "vitest";

import { ClassSetupPage } from "./ClassSetupPage";

const state = vi.hoisted(() => ({
  mine: { data: undefined as unknown, isError: false },
  classes: [] as unknown[],
  curricula: [] as "fail" | unknown[],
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

const wrapper = ({ children }: { children: ReactNode }) => (
  <QueryClientProvider client={new QueryClient()}>{children}</QueryClientProvider>
);
const strip = (html: string) => html.replace(/\s(id|aria-controls|aria-labelledby|for)="[^"]*"/g, "");

const MATHS = {
  course_id: "c-maths",
  name: "JSS1 Mathematics",
  terms: ["First Term", "Second Term"],
  grade_level_id: "g1",
};
const GOLD = {
  class_id: "cl-gold",
  name: "JSS1 Gold",
  grade_level_id: "g1",
  subjects: [{ course_id: "c-maths", name: "JSS1 Mathematics", teachers: [] }],
};

async function show(ready: RegExp | string) {
  const view = render(<ClassSetupPage />, { wrapper });
  await screen.findByText(ready);
  const html = strip(view.container.innerHTML);
  view.unmount();
  return html;
}

it("class setup states", async () => {
  const out: string[] = [];
  state.mine = { data: [{ id: "w", name: "x", role: "teacher" }], isError: false };
  api.getCurricula.mockResolvedValue([MATHS]);
  out.push(await show(/Ask your workspace/));
  state.mine = { data: [{ id: "w", name: "x", role: "owner" }], isError: false };
  api.getCurricula.mockResolvedValue([]);
  out.push(await show(/No curriculum is ready/));
  api.getCurricula.mockResolvedValue([MATHS]);
  state.classes = [];
  out.push(await show("Set up class"));
  state.classes = [GOLD];
  out.push(await show("Set up class"));
  const view = render(<ClassSetupPage />, { wrapper });
  await screen.findByText("Set up class");
  fireEvent.click(screen.getByRole("button", { name: "Second Term" }));
  out.push(strip(view.container.innerHTML));
  view.unmount();
  state.mine = { data: undefined, isError: true };
  out.push(await show(/could not be loaded/));
  expect(out).toMatchSnapshot();
});
