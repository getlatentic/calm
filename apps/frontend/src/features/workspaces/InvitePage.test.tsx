// @vitest-environment jsdom
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import type { ReactNode } from "react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";

import InvitePage from "./InvitePage";

const router = vi.hoisted(() => ({ push: vi.fn(), replace: vi.fn() }));
const me = vi.hoisted(() => ({ role: "teacher" }));
const api = vi.hoisted(() => ({ getInvite: vi.fn(), acceptInvite: vi.fn() }));

vi.mock("@/shared/router", () => ({
  useRouter: () => router,
  useParams: () => ({ token: "tok" }),
  Link: ({ href, children }: { href: string; children: ReactNode }) => <a href={href}>{children}</a>,
}));
vi.mock("@/shared/hooks/useAuthMe", () => ({
  useAuthMe: () => ({ data: me, isLoading: false }),
  useRefreshAuthMe: () => vi.fn(),
}));
vi.mock("@/features/home/hooks/useGoogleSignIn", () => ({
  useGoogleSignIn: () => ({ signIn: vi.fn(), busy: false, error: null }),
}));
vi.mock("./api", () => api);

function wrapper({ children }: { children: ReactNode }) {
  return <QueryClientProvider client={new QueryClient()}>{children}</QueryClientProvider>;
}

beforeEach(() => {
  vi.clearAllMocks();
  me.role = "teacher";
});
afterEach(cleanup);

it("asks a signed-out visitor to sign in with the invited account", () => {
  me.role = "anonymous";
  render(<InvitePage />, { wrapper });

  expect(screen.getByRole("button", { name: /Continue with Google/ })).toBeTruthy();
  expect(api.getInvite).not.toHaveBeenCalled();
});

it("shows the invitation, joins the workspace and opens it", async () => {
  api.getInvite.mockResolvedValue({
    workspace: "Ada's classes",
    invited_by: "Ada Obi",
    email: "bisi@example.org",
    status: "pending",
  });
  api.acceptInvite.mockResolvedValue({ workspace_id: "w1" });
  render(<InvitePage />, { wrapper });

  fireEvent.click(await screen.findByRole("button", { name: "Join workspace" }));

  await waitFor(() => expect(router.push).toHaveBeenCalledWith("/research"));
  expect(api.acceptInvite).toHaveBeenCalledWith("tok");
  expect(screen.getByText(/Ada Obi invited bisi@example.org/)).toBeTruthy();
});

it("says why the wrong account cannot join", async () => {
  api.getInvite.mockResolvedValue({
    workspace: "Ada's classes",
    invited_by: "Ada Obi",
    email: "bisi@example.org",
    status: "pending",
  });
  api.acceptInvite.mockRejectedValue(
    new Error(JSON.stringify({ detail: "this invitation is for bisi@example.org" })),
  );
  render(<InvitePage />, { wrapper });

  fireEvent.click(await screen.findByRole("button", { name: "Join workspace" }));

  expect((await screen.findByRole("alert")).textContent).toBe(
    "this invitation is for bisi@example.org",
  );
  expect(router.push).not.toHaveBeenCalled();
});
