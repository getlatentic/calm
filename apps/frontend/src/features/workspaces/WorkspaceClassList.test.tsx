import type { ReactNode } from "react";

// @vitest-environment jsdom
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, expect, it, vi } from "vitest";

import type { Member } from "./api";

import { WorkspaceClassList } from "./WorkspaceClassList";

const api = vi.hoisted(() => ({ getTeaching: vi.fn(), setTeaching: vi.fn(), renameClass: vi.fn() }));
vi.mock("./api", () => api);
vi.mock("@/features/teaching-workspace/context/TeachingWorkspaceContext", () => ({
  useTeachingWorkspace: () => ({ workspaces: [], currentWorkspace: null, setWorkspace: vi.fn() }),
}));
vi.mock("@/shared/router", () => ({
  Link: ({ href, children }: { children: ReactNode; href: string }) => <a href={href}>{children}</a>,
}));

const ADA: Member = { user_id: "u-ada", name: "Ada Obi", email: null, role: "owner", joined_at: "" };
const BISI: Member = { user_id: "u-bisi", name: "Bisi Ade", email: null, role: "teacher", joined_at: "" };
const gold = (teachers: { name: string; user_id: string }[]) => ({
  class_id: "cl-gold",
  name: "JSS1 Gold",
  grade_level_id: "g1",
  grade: "JSS1",
  subjects: [{ course_id: "c-eng", name: "JSS1 English", subject: "English", teachers }],
});

function wrapper({ children }: { children: ReactNode }) {
  return <QueryClientProvider client={new QueryClient()}>{children}</QueryClientProvider>;
}

beforeEach(() => vi.clearAllMocks());

it("lets the owner tick a member to teach a subject of a class", async () => {
  api.getTeaching.mockResolvedValue({ classes: [gold([{ user_id: "u-ada", name: "Ada Obi" }])], can_change: true });
  api.setTeaching.mockResolvedValue({
    classes: [
      gold([
        { user_id: "u-ada", name: "Ada Obi" },
        { user_id: "u-bisi", name: "Bisi Ade" },
      ]),
    ],
    can_change: true,
  });
  render(<WorkspaceClassList members={[ADA, BISI]} workspaceId="ws-1" />, { wrapper });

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
  render(<WorkspaceClassList members={[ADA, BISI]} workspaceId="ws-1" />, { wrapper });

  expect(await screen.findByText("No teacher yet")).toBeTruthy();
  expect(screen.queryByRole("checkbox")).toBeNull();
  expect(screen.queryByText("Set up a class or subject")).toBeNull();
});

it("names each subject alone, under the class's grade, and lets the owner rename the class", async () => {
  api.getTeaching.mockResolvedValue({ classes: [gold([])], can_change: true });
  api.renameClass.mockResolvedValue(undefined);
  render(<WorkspaceClassList members={[ADA]} workspaceId="ws-1" />, { wrapper });

  expect(await screen.findByText("English")).toBeTruthy();
  expect(screen.getByText("Grade JSS1")).toBeTruthy();
  fireEvent.click(screen.getByRole("button", { name: "Rename" }));
  fireEvent.change(screen.getByLabelText("Class name"), { target: { value: "JSS1 Blue" } });
  fireEvent.click(screen.getByRole("button", { name: "Save" }));

  await waitFor(() => expect(api.renameClass).toHaveBeenCalledWith("ws-1", "cl-gold", "JSS1 Blue"));
});

it("says the classes did not load instead of showing nothing", async () => {
  api.getTeaching.mockRejectedValue(new Error("offline"));
  const noRetry = ({ children }: { children: ReactNode }) => (
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      {children}
    </QueryClientProvider>
  );
  render(<WorkspaceClassList members={[ADA]} workspaceId="ws-1" />, { wrapper: noRetry });

  const alertBox = await screen.findByRole("alert");

  expect(alertBox.textContent).toContain("did not load");
});
