import type { ReactNode } from "react";

// @vitest-environment jsdom
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";

import { GuestSignIn } from "./GuestSignIn";

const auth = vi.hoisted(() => ({ me: { role: "teacher", is_guest: true } }));
const api = vi.hoisted(() => ({ apiFetch: vi.fn() }));
vi.mock("@/shared/hooks/useAuthMe", () => ({ useAuthMe: () => ({ data: auth.me }) }));
vi.mock("@/shared/api/client", () => ({ API_BASE_URL: "https://api.example/api", apiFetch: api.apiFetch }));

const assign = vi.fn<(url: string) => void>();
vi.stubGlobal("location", { assign, origin: "http://localhost:3000" });

afterEach(() => {
  assign.mockReset();
  api.apiFetch.mockReset();
});

function withQueries(children: ReactNode) {
  return <QueryClientProvider client={new QueryClient()}>{children}</QueryClientProvider>;
}

it("takes a guest to Google sign-in with a claim on their work", async () => {
  api.apiFetch.mockResolvedValue({ guest_claim: "claim-1" });
  render(withQueries(<GuestSignIn />));

  fireEvent.click(screen.getByTestId("guest-sign-in"));

  await waitFor(() => expect(assign).toHaveBeenCalledOnce());
  const url = new URL(assign.mock.calls[0][0]);
  expect(api.apiFetch).toHaveBeenCalledWith("/auth/guest-teacher/claim", { method: "POST" });
  expect(url.pathname).toBe("/api/auth/oidc/google/start");
  expect(url.searchParams.get("guest_claim")).toBe("claim-1");
  expect(url.searchParams.get("next")).toBe("/app");
});

it("stays on the page, ready to try again, when the claim is refused", async () => {
  api.apiFetch.mockRejectedValue(new Error("offline"));
  render(withQueries(<GuestSignIn />));

  fireEvent.click(screen.getByTestId("guest-sign-in"));

  await waitFor(() => expect(screen.getByTestId("guest-sign-in").textContent).toBe("Try signing in again"));
  expect(assign).not.toHaveBeenCalled();
});

it("shows nothing to a teacher who signed in", () => {
  auth.me = { role: "teacher", is_guest: false };
  render(withQueries(<GuestSignIn />));

  expect(screen.queryByTestId("guest-sign-in")).toBeNull();
});
