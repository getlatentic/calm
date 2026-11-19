// @vitest-environment jsdom
import { cleanup, render, screen } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router";
import { afterEach, beforeEach, expect, it, vi } from "vitest";

import { NeedsAClass } from "./NeedsAClass";

const state = vi.hoisted(() => ({ role: "teacher", workspaces: [] as unknown[], isLoading: false }));

vi.mock("@/shared/hooks/useAuthMe", () => ({ useAuthMe: () => ({ data: { role: state.role } }) }));
vi.mock("@/features/teaching-workspace/context/TeachingWorkspaceContext", () => ({
  useTeachingWorkspace: () => ({ workspaces: state.workspaces, isLoading: state.isLoading }),
}));

function at(path: string) {
  render(
    <MemoryRouter initialEntries={[path]}>
      <Routes>
        <Route path="/research/teacher/setup" element={<p>setup page</p>} />
        <Route path="*" element={<NeedsAClass>class page</NeedsAClass>} />
      </Routes>
    </MemoryRouter>,
  );
}

beforeEach(() => {
  state.role = "teacher";
  state.workspaces = [];
  state.isLoading = false;
});
afterEach(cleanup);

it("sends a teacher with no class to set one up", () => {
  at("/research/teacher/lessons");
  expect(screen.getByText("setup page")).toBeTruthy();
});

it("lets a teacher with a class, a researcher, or a still-loading list through", () => {
  state.workspaces = [{ id: "tw-1" }];
  at("/research/teacher/lessons");
  expect(screen.getByText("class page")).toBeTruthy();
  cleanup();

  state.workspaces = [];
  state.role = "research_manager";
  at("/research/teacher/lessons");
  expect(screen.getByText("class page")).toBeTruthy();
  cleanup();

  state.role = "teacher";
  state.isLoading = true;
  at("/research/teacher/lessons");
  expect(screen.getByText("class page")).toBeTruthy();
});

it("keeps settings open without a class", () => {
  at("/research/teacher/settings");
  expect(screen.getByText("class page")).toBeTruthy();
});
