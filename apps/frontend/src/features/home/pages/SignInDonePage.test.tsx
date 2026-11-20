// @vitest-environment jsdom
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, render, screen, waitFor } from "@testing-library/react";
import { StrictMode } from "react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";

import SignInDonePage from "./SignInDonePage";

const router = vi.hoisted(() => ({ push: vi.fn(), replace: vi.fn() }));
const api = vi.hoisted(() => ({ apiFetch: vi.fn() }));
const auth = vi.hoisted(() => ({ setSessionToken: vi.fn() }));

vi.mock("@/shared/router", () => ({
  useRouter: () => router,
  useSearchParams: () => new URLSearchParams(window.location.search),
  Link: ({ href, children }: { href: string; children: React.ReactNode }) => (
    <a href={href}>{children}</a>
  ),
}));
vi.mock("@/shared/api/client", () => ({ apiFetch: api.apiFetch }));
vi.mock("@/shared/lib/auth", () => auth);
vi.mock("@/shared/hooks/useAuthMe", () => ({
  useRefreshAuthMe: () => vi.fn(),
}));

const show = (url: string) => {
  window.history.replaceState(null, "", url);
  render(
    <StrictMode>
      <QueryClientProvider client={new QueryClient()}>
        <SignInDonePage />
      </QueryClientProvider>
    </StrictMode>,
  );
};

beforeEach(() => vi.clearAllMocks());
afterEach(cleanup);

it("trades the code once for a session, takes it out of the address, and opens the page asked for", async () => {
  api.apiFetch.mockResolvedValue({
    session_token: "session-1",
    role: "teacher",
  });

  show("/sign-in/done?next=/invites/tok-1#code=one-time-code");

  await waitFor(() =>
    expect(router.replace).toHaveBeenCalledWith("/invites/tok-1"),
  );
  expect(api.apiFetch).toHaveBeenCalledTimes(1);
  expect(api.apiFetch).toHaveBeenCalledWith("/auth/oidc/handoff", {
    method: "POST",
    body: JSON.stringify({ code: "one-time-code" }),
  });
  expect(auth.setSessionToken).toHaveBeenCalledWith("session-1");
  expect(window.location.hash).toBe("");
});

it("never opens a page of another site", async () => {
  api.apiFetch.mockResolvedValue({
    session_token: "session-1",
    role: "teacher",
  });

  show("/sign-in/done?next=//evil.example#code=one-time-code");

  await waitFor(() => expect(router.replace).toHaveBeenCalledWith("/app"));
});

it("offers to sign in again when the code is missing or used", async () => {
  api.apiFetch.mockRejectedValue(new Error("401"));

  show("/sign-in/done?next=/research#code=used-code");

  expect((await screen.findByRole("alert")).textContent).toBe(
    "This sign-in expired.",
  );
  expect(auth.setSessionToken).not.toHaveBeenCalled();
  expect(router.replace).not.toHaveBeenCalled();
});
