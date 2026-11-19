// @vitest-environment jsdom
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import type { ReactNode } from "react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";

import type { Member } from "./api";
import { WorkspaceClassList } from "./WorkspaceClassList";

const api = vi.hoisted(() => ({ getTeaching: vi.fn(), setTeaching: vi.fn() }));
vi.mock("./api", () => api);
vi.mock("@/shared/router", () => ({
  Link: ({ href, children }: { href: string; children: ReactNode }) => <a href={href}>{children}</a>,
}));

const ADA: Member = { user_id: "u-ada", name: "Ada Obi", email: null, role: "owner", joined_at: "" };
const BISI: Member = { user_id: "u-bisi", name: "Bisi Ade", email: null, role: "teacher", joined_at: "" };
const gold = (teachers: { user_id: string; name: string }[]) => ({
  class_id: "cl-gold",
  name: "JSS1 Gold",
  grade_level_id: "g1",
  subjects: [{ course_id: "c-eng", name: "JSS1 English", teachers }],
});

function wrapper({ children }: { children: ReactNode }) {
  return <QueryClientProvider client={new QueryClient()}>{children}</QueryClientProvider>;
}

beforeEach(() => vi.clearAllMocks());
afterEach(cleanup);

it("lets the owner tick a member to teach a subject of a class", async () => {
  api.getTeaching.mockResolvedValue({ classes: [gold([{ user_id: "u-ada", name: "Ada Obi" }])], can_change: true });
  api.setTeaching.mockResolvedValue({
    classes: [gold([{ user_id: "u-ada", name: "Ada Obi" }, { user_id: "u-bisi", name: "Bisi Ade" }])],
    can_change: true,
  });
  render(<WorkspaceClassList workspaceId="ws-1" members={[ADA, BISI]} />, { wrapper });

  const bisi = await screen.findByRole("checkbox", { name: "Bisi Ade" });
  expect(bisi.getAttribute("aria-checked")).toBe("false");
  expect(screen.getByRole("checkbox", { name: "Ada Obi" }).getAttribute("aria-checked")).toBe("true");
  fireEvent.click(bisi);

  await waitFor(() =>
    expect(api.setTeaching).toHaveBeenCalledWith("ws-1", {
      classId: "cl-gold",
      courseId: "c-eng",
      userId: "u-bisi",
      teaches: true,
    }),
  );
  await waitFor(() =>
    expect(screen.getByRole("checkbox", { name: "Bisi Ade" }).getAttribute("aria-checked")).toBe("true"),
  );
});

it("shows a teacher who teaches each subject, without changing it", async () => {
  api.getTeaching.mockResolvedValue({ classes: [gold([])], can_change: false });
  render(<WorkspaceClassList workspaceId="ws-1" members={[ADA, BISI]} />, { wrapper });

  expect(await screen.findByText("No teacher yet")).toBeTruthy();
  expect(screen.queryByRole("checkbox")).toBeNull();
  expect(screen.queryByText("Set up a class or subject")).toBeNull();
});
