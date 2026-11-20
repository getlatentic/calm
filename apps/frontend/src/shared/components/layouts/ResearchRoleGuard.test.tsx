// @vitest-environment jsdom
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";

import { ResearchRoleGuard } from "./ResearchRoleGuard";

const page = vi.hoisted(() => ({ path: "/", role: "admin" }));

vi.mock("@/shared/router", () => ({
  usePathname: () => page.path,
  Link: ({ href, children }: { href: string; children: React.ReactNode }) => <a href={href}>{children}</a>,
}));
vi.mock("@/shared/hooks/useAuthMe", () => ({ useAuthMe: () => ({ data: { role: page.role } }) }));

afterEach(cleanup);

function opens(path: string, role: string): boolean {
  page.path = path;
  page.role = role;
  render(
    <ResearchRoleGuard>
      <p>the page</p>
    </ResearchRoleGuard>,
  );
  const shown = screen.queryByText("the page") !== null;
  cleanup();
  return shown;
}

it("lets an admin teach and open the admin tools", () => {
  expect(opens("/app/lessons", "admin")).toBe(true);
  expect(opens("/admin", "admin")).toBe(true);
  expect(opens("/admin/users", "admin")).toBe(true);
});

it("keeps the admin tools from teachers and the experiments from admins", () => {
  expect(opens("/admin", "teacher")).toBe(false);
  expect(opens("/admin/users", "teacher")).toBe(false);
  expect(opens("/research/experiments/e-1", "admin")).toBe(false);
});
