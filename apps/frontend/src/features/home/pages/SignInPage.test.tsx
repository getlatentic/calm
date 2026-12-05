// @vitest-environment jsdom
import { fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";

import SignInPage from "./SignInPage";

const router = vi.hoisted(() => ({ push: vi.fn(), replace: vi.fn() }));
const search = vi.hoisted(() => ({ params: new URLSearchParams() }));

vi.mock("@/shared/router", () => ({
  useRouter: () => router,
  useSearchParams: () => search.params,
  Link: ({ href, children }: { children: React.ReactNode; href: string; }) => (
    <a href={href}>{children}</a>
  ),
}));
vi.mock("@/shared/api/client", () => ({
  API_BASE_URL: "https://api.example/api",
}));
vi.mock("@/shared/hooks/useAuthMe", () => ({
  useAuthMe: () => ({ data: { role: "anonymous" } }),
}));

const assign = vi.fn();
beforeEach(() => {
  vi.clearAllMocks();
  search.params = new URLSearchParams();
  vi.stubGlobal("location", {
    hash: window.location.hash,
    pathname: window.location.pathname,
    search: window.location.search,
    origin: "https://calm.example",
    assign,
  });
});
afterEach(() => {
  vi.unstubAllGlobals();
});

it("sends the browser through the API to Google, to come back to the workspace", () => {
  render(<SignInPage />);

  fireEvent.click(screen.getByTestId("google-sign-in"));

  expect(assign).toHaveBeenCalledWith(
    "https://api.example/api/auth/oidc/google/start?origin=https%3A%2F%2Fcalm.example&next=%2Fapp",
  );
  expect(screen.getByTestId("google-sign-in").textContent).toContain(
    "Signing in",
  );
});

it("says so when Google sign-in did not finish", () => {
  search.params = new URLSearchParams("error=failed");
  render(<SignInPage />);

  expect(screen.getByTestId("sign-in-error")).toBeTruthy();
});

it("says nothing when the visitor turned Google sign-in down", () => {
  search.params = new URLSearchParams("error=cancelled");
  render(<SignInPage />);

  expect(screen.queryByTestId("sign-in-error")).toBeNull();
  expect(screen.queryByLabelText("Access code")).toBeNull();
});

it("goes on to the page the visitor asked for, and only a page of this site", () => {
  search.params = new URLSearchParams("next=%2Fapp%2Fclasses");
  const view = render(<SignInPage />);
  fireEvent.click(screen.getByTestId("google-sign-in"));
  expect(assign).toHaveBeenCalledWith(
    "https://api.example/api/auth/oidc/google/start?origin=https%3A%2F%2Fcalm.example&next=%2Fapp%2Fclasses",
  );
  view.unmount();

  search.params = new URLSearchParams("next=https%3A%2F%2Fevil.example");
  render(<SignInPage />);
  fireEvent.click(screen.getByTestId("google-sign-in"));
  expect(assign).toHaveBeenLastCalledWith(
    "https://api.example/api/auth/oidc/google/start?origin=https%3A%2F%2Fcalm.example&next=%2Fapp",
  );
});

it("says when the Google account's email belongs to another account", () => {
  search.params = new URLSearchParams("error=email_in_use");
  render(<SignInPage />);

  expect(screen.getByTestId("sign-in-error").textContent).toContain("another CALM account");
});
