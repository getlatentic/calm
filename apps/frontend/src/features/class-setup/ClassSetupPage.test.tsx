// @vitest-environment jsdom
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import type { ReactNode } from "react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";

import { pickOption } from "@/shared/testing/pickOption";

import { ClassSetupPage } from "./ClassSetupPage";

const router = vi.hoisted(() => ({ push: vi.fn(), replace: vi.fn() }));
const setWorkspace = vi.hoisted(() => vi.fn());
const mine = vi.hoisted(() => ({ data: [] as { id: string; name: string; role: string }[] }));
const api = vi.hoisted(() => ({ getCurricula: vi.fn(), addClass: vi.fn() }));

vi.mock("@/shared/router", () => ({ useRouter: () => router }));
vi.mock("@/features/teaching-workspace/context/TeachingWorkspaceContext", () => ({
  useTeachingWorkspace: () => ({ setWorkspace }),
}));
vi.mock("@/features/workspaces/useWorkspaces", () => ({
  useMyWorkspaces: () => ({ data: mine.data, isError: false }),
}));
vi.mock("./api", () => api);

const MATHS = { course_id: "c-maths", name: "JSS1 Mathematics", terms: ["First Term", "Second Term"] };
const SCIENCE = { course_id: "c-science", name: "JSS1 Basic Science", terms: ["First Term"] };

function wrapper({ children }: { children: ReactNode }) {
  return <QueryClientProvider client={new QueryClient()}>{children}</QueryClientProvider>;
}

beforeEach(() => {
  vi.clearAllMocks();
  mine.data = [
    { id: "ws-other", name: "Research School", role: "teacher" },
    { id: "ws-own", name: "Ada's classes", role: "owner" },
  ];
  api.getCurricula.mockResolvedValue([MATHS, SCIENCE]);
});
afterEach(cleanup);

it("sets up the class in the owned workspace and opens it on the term taught now", async () => {
  api.addClass.mockResolvedValue({ teaching_workspace_id: "tw-1" });
  render(<ClassSetupPage />, { wrapper });

  fireEvent.change(await screen.findByLabelText("Class name"), { target: { value: " JSS1 Gold " } });
  fireEvent.click(screen.getByRole("button", { name: "Second Term" }));
  fireEvent.click(screen.getByRole("button", { name: "Set up class" }));

  await waitFor(() => expect(router.replace).toHaveBeenCalledWith("/research/teacher/lessons"));
  expect(api.addClass).toHaveBeenCalledWith("ws-own", {
    course_id: "c-maths",
    name: "JSS1 Gold",
    term: "Second Term",
  });
  expect(setWorkspace).toHaveBeenCalledWith({ id: "tw-1" });
});

it("offers only the terms of the chosen curriculum", async () => {
  render(<ClassSetupPage />, { wrapper });
  fireEvent.click(await screen.findByRole("button", { name: "Second Term" }));

  await pickOption(screen.getByRole("combobox", { name: "Curriculum" }), "JSS1 Basic Science");

  expect(screen.queryByRole("button", { name: "Second Term" })).toBeNull();
  expect(screen.getByRole("button", { name: "First Term" }).getAttribute("aria-pressed")).toBe("true");
});

it("says why a class was not set up", async () => {
  api.addClass.mockRejectedValue(new Error(JSON.stringify({ detail: "this workspace already has a class JSS1 Gold" })));
  render(<ClassSetupPage />, { wrapper });

  fireEvent.change(await screen.findByLabelText("Class name"), { target: { value: "JSS1 Gold" } });
  fireEvent.click(screen.getByRole("button", { name: "Set up class" }));

  expect((await screen.findByRole("alert")).textContent).toBe("this workspace already has a class JSS1 Gold");
  expect(router.replace).not.toHaveBeenCalled();
});

it("sends a teacher who owns no workspace to its owner", async () => {
  mine.data = [{ id: "ws-other", name: "Research School", role: "teacher" }];
  render(<ClassSetupPage />, { wrapper });

  expect(await screen.findByText(/Ask your workspace's owner/)).toBeTruthy();
});
