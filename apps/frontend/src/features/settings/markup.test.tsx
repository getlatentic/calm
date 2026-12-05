// @vitest-environment jsdom
import { render } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router";
import { expect, it, vi } from "vitest";

import { AccountPage } from "./AccountPage";
import { PreferencesPage } from "./PreferencesPage";
import { SettingsLayout } from "./SettingsLayout";

const state = vi.hoisted(() => ({
  prefs: { preferences: undefined as unknown, isLoading: false, isError: false },
  me: undefined as unknown,
  workspaces: [] as unknown[],
}));
vi.mock("./usePreferences", () => ({
  usePreferences: () => ({ ...state.prefs, switchMaterial: vi.fn(), isSaving: false }),
}));
vi.mock("@/shared/hooks/useAuthMe", () => ({ useAuthMe: () => ({ data: state.me }) }));
vi.mock("@/features/workspaces/useWorkspaces", () => ({ useMyWorkspaces: () => ({ data: state.workspaces }) }));

const strip = (html: string) => html.replace(/\s(id|aria-controls|aria-labelledby|for)="[^"]*"/g, "");
const inRouter = (ui: React.ReactElement, at = "/") => {
  const view = render(<MemoryRouter initialEntries={[at]}>{ui}</MemoryRouter>);
  const html = strip(view.container.innerHTML);
  view.unmount();
  return html;
};

const materials = [
  { type: "lesson-note", label: "Lesson note", description: "A note.", core: true, enabled: true },
  { type: "slide-deck", label: "Slides", description: "Slides.", core: false, enabled: false },
];

it("settings pages", () => {
  const out: string[] = [];
  state.me = { full_name: "Ada Obi", email: "ada@x.org", role: "teacher", auth_provider: "google" };
  out.push(inRouter(<AccountPage />));
  state.prefs = { preferences: { materials }, isLoading: false, isError: false };
  out.push(inRouter(<PreferencesPage />));
  state.prefs = { preferences: undefined, isLoading: true, isError: true };
  out.push(inRouter(<PreferencesPage />));
  state.workspaces = [{ id: "w1", name: "Ada's classes", role: "owner" }];
  out.push(
    inRouter(
      <Routes>
        <Route element={<SettingsLayout />} path="/app/settings">
          <Route element={<p>child</p>} path="account" />
        </Route>
      </Routes>,
      "/app/settings/account",
    ),
  );
  state.workspaces = [];
  out.push(
    inRouter(
      <Routes>
        <Route element={<SettingsLayout />} path="/app/settings">
          <Route element={<p>child</p>} path="account" />
        </Route>
      </Routes>,
      "/app/settings/account",
    ),
  );
  expect(out).toMatchSnapshot();
});
