// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router";
import { afterEach, expect, it } from "vitest";

import { Link } from "@/shared/router";

import { WorkspaceShell } from "./WorkspaceShell";

afterEach(cleanup);

function renderShell() {
  return render(
    <MemoryRouter initialEntries={["/lessons"]}>
      <WorkspaceShell
        top={<span>Plan-to-Tutor</span>}
        sidebar={<Link href="/learners">Learners</Link>}
      >
        <p>The page</p>
      </WorkspaceShell>
    </MemoryRouter>,
  );
}

const sidebar = () => document.getElementById("workspace-sidebar");

it("keeps the sidebar behind the Menu button on a narrow screen", () => {
  renderShell();
  const menu = screen.getByRole("button", { name: "Menu" });

  expect(menu.getAttribute("aria-expanded")).toBe("false");
  expect(sidebar()?.className).toMatch(/(^| )hidden( |$)/);

  fireEvent.click(menu);

  expect(screen.getByRole("button", { name: "Close" }).getAttribute("aria-expanded")).toBe("true");
  expect(sidebar()?.className).not.toMatch(/(^| )hidden( |$)/);
});

it("closes the menu when the teacher opens a page from it", () => {
  renderShell();
  fireEvent.click(screen.getByRole("button", { name: "Menu" }));

  fireEvent.click(screen.getByRole("link", { name: "Learners" }));

  expect(screen.getByRole("button", { name: "Menu" }).getAttribute("aria-expanded")).toBe("false");
});

it("has no Menu button when there is no sidebar", () => {
  render(
    <MemoryRouter>
      <WorkspaceShell top={<span>Plan-to-Tutor</span>}>
        <p>The page</p>
      </WorkspaceShell>
    </MemoryRouter>,
  );

  expect(screen.queryByRole("button", { name: "Menu" })).toBeNull();
});
