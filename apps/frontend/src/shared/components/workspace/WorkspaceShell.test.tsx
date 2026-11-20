// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router";
import { afterEach, expect, it, vi } from "vitest";

import { Link } from "@/shared/router";

import { WorkspaceShell } from "./WorkspaceShell";

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

/** A screen at least as wide as ``minWidth`` answers its media queries. */
function screenWidth(width: number) {
  vi.stubGlobal("matchMedia", (query: string) => ({
    matches: width >= Number(/min-width: (\d+)px/.exec(query)?.[1] ?? 0),
    addEventListener: () => undefined,
    removeEventListener: () => undefined,
  }));
}

function renderShell() {
  return render(
    <MemoryRouter initialEntries={["/lessons"]}>
      <WorkspaceShell top={<span>CALM</span>} sidebar={<Link href="/learners">Learners</Link>}>
        <p>The page</p>
      </WorkspaceShell>
    </MemoryRouter>,
  );
}

it("keeps the navigation beside the page on a wide screen", () => {
  screenWidth(1280);
  renderShell();

  expect(screen.getByRole("navigation", { name: "Workspace" })).toBeTruthy();
  expect(screen.queryByRole("button", { name: "Open navigation" })).toBeNull();
});

it("slides the navigation in from the left on a narrow screen, and closes it on a page", async () => {
  screenWidth(400);
  renderShell();
  expect(screen.queryByRole("navigation", { name: "Workspace" })).toBeNull();

  fireEvent.click(screen.getByRole("button", { name: "Open navigation" }));
  fireEvent.click(await screen.findByRole("link", { name: "Learners" }));

  await waitFor(() => expect(screen.queryByRole("navigation", { name: "Workspace" })).toBeNull());
  expect(screen.getByText("The page")).toBeTruthy();
});

it("has no navigation button when there is no sidebar", () => {
  screenWidth(400);
  render(
    <MemoryRouter>
      <WorkspaceShell top={<span>CALM</span>}>
        <p>The page</p>
      </WorkspaceShell>
    </MemoryRouter>,
  );

  expect(screen.queryByRole("button", { name: "Open navigation" })).toBeNull();
});
