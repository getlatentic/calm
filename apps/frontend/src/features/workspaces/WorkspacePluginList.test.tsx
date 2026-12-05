import type { ReactNode } from "react";

// @vitest-environment jsdom
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, expect, it, vi } from "vitest";

import { WorkspacePluginList } from "./WorkspacePluginList";

const api = vi.hoisted(() => ({
  getWorkspacePlugins: vi.fn(),
  addWorkspacePlugin: vi.fn(),
  removeWorkspacePlugin: vi.fn(),
}));
vi.mock("./api", () => api);

const FLASHCARDS = {
  folder: "flashcards",
  description: "Flashcards on each objective.",
  version: "1.0.0",
  adds: ["Flashcards"],
};

function wrapper({ children }: { children: ReactNode }) {
  return <QueryClientProvider client={new QueryClient()}>{children}</QueryClientProvider>;
}

beforeEach(() => vi.clearAllMocks());

it("lets the owner add a plugin to the workspace, then remove it", async () => {
  api.getWorkspacePlugins.mockResolvedValue({ plugins: [{ ...FLASHCARDS, added: false }], can_change: true });
  api.addWorkspacePlugin.mockResolvedValue({ plugins: [{ ...FLASHCARDS, added: true }], can_change: true });
  render(<WorkspacePluginList workspaceId="ws-1" />, { wrapper });

  fireEvent.click(await screen.findByRole("button", { name: "Add Flashcards" }));

  expect(await screen.findByRole("button", { name: "Remove Flashcards" })).toBeTruthy();
  expect(api.addWorkspacePlugin).toHaveBeenCalledWith("ws-1", "flashcards");
  api.removeWorkspacePlugin.mockResolvedValue({ plugins: [{ ...FLASHCARDS, added: false }], can_change: true });
  fireEvent.click(screen.getByRole("button", { name: "Remove Flashcards" }));
  await waitFor(() => expect(api.removeWorkspacePlugin).toHaveBeenCalledWith("ws-1", "flashcards"));
});

it("shows a teacher which plugins the workspace has, without changing them", async () => {
  api.getWorkspacePlugins.mockResolvedValue({ plugins: [{ ...FLASHCARDS, added: true }], can_change: false });
  render(<WorkspacePluginList workspaceId="ws-1" />, { wrapper });

  expect(await screen.findByText("Added")).toBeTruthy();
  expect(screen.queryByRole("button")).toBeNull();
});

it("says why the plugin was not changed", async () => {
  api.getWorkspacePlugins.mockResolvedValue({ plugins: [{ ...FLASHCARDS, added: false }], can_change: true });
  api.addWorkspacePlugin.mockRejectedValue(new Error(JSON.stringify({ detail: "only_the_owner_changes_plugins" })));
  render(<WorkspacePluginList workspaceId="ws-1" />, { wrapper });

  fireEvent.click(await screen.findByRole("button", { name: "Add Flashcards" }));

  const alertBox = await screen.findByRole("alert");

  expect(alertBox.textContent).toBe("only_the_owner_changes_plugins");
});

it("says the plugins did not load instead of showing nothing", async () => {
  api.getWorkspacePlugins.mockRejectedValue(new Error("offline"));
  const noRetry = ({ children }: { children: ReactNode }) => (
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      {children}
    </QueryClientProvider>
  );
  render(<WorkspacePluginList workspaceId="ws-1" />, { wrapper: noRetry });

  const alertBox = await screen.findByRole("alert");

  expect(alertBox.textContent).toContain("did not load");
});
