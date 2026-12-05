// @vitest-environment jsdom
import { render, screen } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router";
import { beforeEach, expect, it, vi } from "vitest";

import { NeedsAClass } from "./NeedsAClass";

const state = vi.hoisted(() => ({ role: "teacher", workspaces: [] as unknown[], isLoading: false }));

vi.mock("@/shared/hooks/useAuthMe", () => ({ useAuthMe: () => ({ data: { role: state.role } }) }));
vi.mock("@/features/teaching-workspace/context/TeachingWorkspaceContext", () => ({
  useTeachingWorkspace: () => ({ workspaces: state.workspaces, isLoading: state.isLoading }),
}));

function at(path: string) {
  return render(
    <MemoryRouter initialEntries={[path]}>
      <Routes>
        <Route element={<p>setup page</p>} path="/app/setup" />
        <Route element={<NeedsAClass>class page</NeedsAClass>} path="*" />
      </Routes>
    </MemoryRouter>,
  );
}

beforeEach(() => {
  state.role = "teacher";
  state.workspaces = [];
  state.isLoading = false;
});

it("sends a teacher with no class to set one up", () => {
  at("/app/lessons");
  expect(screen.getByText("setup page")).toBeTruthy();
});

it("lets a teacher with a class, a researcher, or a still-loading list through", () => {
  state.workspaces = [{ id: "tw-1" }];
  const view = at("/app/lessons");
  expect(screen.getByText("class page")).toBeTruthy();
  view.unmount();

  state.workspaces = [];
  state.role = "research_manager";
  const utils = at("/app/lessons");
  expect(screen.getByText("class page")).toBeTruthy();
  utils.unmount();

  state.role = "teacher";
  state.isLoading = true;
  at("/app/lessons");
  expect(screen.getByText("class page")).toBeTruthy();
});

it("keeps settings open without a class", () => {
  at("/app/settings");
  expect(screen.getByText("class page")).toBeTruthy();
});
