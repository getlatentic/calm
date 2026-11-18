// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";

import SignInPage from "./SignInPage";

const router = vi.hoisted(() => ({ push: vi.fn(), replace: vi.fn() }));
const api = vi.hoisted(() => ({ apiFetch: vi.fn() }));
const auth = vi.hoisted(() => ({ setSessionToken: vi.fn() }));
const google = vi.hoisted(() => ({ prepareGoogleSignIn: vi.fn(), googleIdToken: vi.fn() }));

vi.mock("@/shared/router", () => ({
  useRouter: () => router,
  Link: ({ href, children }: { href: string; children: React.ReactNode }) => <a href={href}>{children}</a>,
}));
vi.mock("@/shared/api/client", () => ({ apiFetch: api.apiFetch }));
vi.mock("@/shared/lib/auth", () => auth);
vi.mock("@/shared/auth/googleSignIn", () => google);
vi.mock("@/shared/hooks/useAuthMe", () => ({
  useAuthMe: () => ({ data: { role: "anonymous" } }),
  useRefreshAuthMe: () => vi.fn(),
}));

beforeEach(() => vi.clearAllMocks());
afterEach(cleanup);

it("signs in with Google: the API's session is kept and the workspace opens", async () => {
  google.googleIdToken.mockResolvedValue("firebase-id-token");
  api.apiFetch.mockResolvedValue({ session_token: "session-1", role: "teacher", new_account: true });
  render(<SignInPage />);

  fireEvent.click(screen.getByRole("button", { name: /Continue with Google/ }));

  await waitFor(() => expect(router.push).toHaveBeenCalledWith("/research"));
  expect(api.apiFetch).toHaveBeenCalledWith("/auth/google", {
    method: "POST",
    body: JSON.stringify({ id_token: "firebase-id-token" }),
  });
  expect(auth.setSessionToken).toHaveBeenCalledWith("session-1");
});

it("says so when Google sign-in does not finish, and stays put", async () => {
  google.googleIdToken.mockResolvedValue("firebase-id-token");
  api.apiFetch.mockRejectedValue(new Error("401"));
  render(<SignInPage />);

  fireEvent.click(screen.getByRole("button", { name: /Continue with Google/ }));

  expect((await screen.findByRole("alert")).textContent).toBe(
    "Google sign-in did not finish. Try again.",
  );
  expect(auth.setSessionToken).not.toHaveBeenCalled();
  expect(router.push).not.toHaveBeenCalled();
});

it("offers Google only, with no access code", () => {
  render(<SignInPage />);

  expect(screen.getByRole("button", { name: /Continue with Google/ })).toBeTruthy();
  expect(screen.queryByLabelText("Access code")).toBeNull();
});
