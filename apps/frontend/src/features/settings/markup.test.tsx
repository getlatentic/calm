// @vitest-environment jsdom
import { cleanup, render } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router";
import { afterEach, expect, it, vi } from "vitest";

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

afterEach(cleanup);
const strip = (html: string) => html.replace(/\s(id|aria-controls|aria-labelledby|for)="[^"]*"/g, "");
const inRouter = (ui: React.ReactElement, at = "/") =>
  strip(render(<MemoryRouter initialEntries={[at]}>{ui}</MemoryRouter>).container.innerHTML);

const materials = [
  { type: "lesson-note", label: "Lesson note", description: "A note.", core: true, enabled: true },
  { type: "slide-deck", label: "Slides", description: "Slides.", core: false, enabled: false },
];

it("settings pages", () => {
  const out: string[] = [];
  state.me = { full_name: "Ada Obi", email: "ada@x.org", role: "teacher", auth_provider: "google" };
  out.push(inRouter(<AccountPage />));
  cleanup();
  state.prefs = { preferences: { materials }, isLoading: false, isError: false };
  out.push(inRouter(<PreferencesPage />));
  cleanup();
  state.prefs = { preferences: undefined, isLoading: true, isError: true };
  out.push(inRouter(<PreferencesPage />));
  cleanup();
  state.workspaces = [{ id: "w1", name: "Ada's classes", role: "owner" }];
  out.push(
    inRouter(
      <Routes>
        <Route path="/app/settings" element={<SettingsLayout />}>
          <Route path="account" element={<p>child</p>} />
        </Route>
      </Routes>,
      "/app/settings/account",
    ),
  );
  cleanup();
  state.workspaces = [];
  out.push(
    inRouter(
      <Routes>
        <Route path="/app/settings" element={<SettingsLayout />}>
          <Route path="account" element={<p>child</p>} />
        </Route>
      </Routes>,
      "/app/settings/account",
    ),
  );
  expect(out).toMatchSnapshot();
});
