import type { ReactNode } from "react";

// @vitest-environment jsdom
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, expect, it, vi } from "vitest";

import ChangePasswordPage from "./ChangePasswordPage";
import LearnerSignInPage from "./LearnerSignInPage";

const router = vi.hoisted(() => ({ replace: vi.fn(), push: vi.fn() }));
const refresh = vi.hoisted(() => vi.fn());
const api = vi.hoisted(() => ({ signInLearner: vi.fn(), changeLearnerPassword: vi.fn() }));
const auth = vi.hoisted(() => ({ setSessionToken: vi.fn() }));
vi.mock("../api/learnerSignIn", () => api);
vi.mock("@/shared/lib/auth", () => auth);
vi.mock("@/shared/hooks/useAuthMe", () => ({
  useRefreshAuthMe: () => refresh,
  useAuthMe: () => ({ data: { full_name: "Ada Obi" } }),
}));
vi.mock("@/shared/brand/Wordmark", () => ({ Wordmark: () => null }));
vi.mock("@/shared/router", () => ({
  useRouter: () => router,
  Link: ({ href, children }: { children: ReactNode; href: string; }) => <a href={href}>{children}</a>,
}));

function wrapper({ children }: { children: ReactNode }) {
  return <QueryClientProvider client={new QueryClient()}>{children}</QueryClientProvider>;
}

beforeEach(() => vi.clearAllMocks());

it("signs a learner in with their student ID and opens their portal", async () => {
  api.signInLearner.mockResolvedValue({ session_token: "tok", must_change: true });
  render(<LearnerSignInPage />, { wrapper });

  fireEvent.change(screen.getByLabelText("Student ID"), { target: { value: " obi-4821 " } });
  fireEvent.change(screen.getByLabelText("Password"), { target: { value: "obi" } });
  fireEvent.click(screen.getByRole("button", { name: "Sign in" }));

  await waitFor(() => expect(router.replace).toHaveBeenCalledWith("/learn"));
  expect(api.signInLearner).toHaveBeenCalledWith("obi-4821", "obi");
  expect(auth.setSessionToken).toHaveBeenCalledWith("tok");
});

it("says when the student ID and password do not match", async () => {
  api.signInLearner.mockRejectedValue(
    new Error(JSON.stringify({ detail: "That student ID and password do not match." })),
  );
  render(<LearnerSignInPage />, { wrapper });

  fireEvent.change(screen.getByLabelText("Student ID"), { target: { value: "OBI-4821" } });
  fireEvent.change(screen.getByLabelText("Password"), { target: { value: "nope" } });
  fireEvent.click(screen.getByRole("button", { name: "Sign in" }));

  const alertBox = await screen.findByRole("alert");

  expect(alertBox.textContent).toBe("That student ID and password do not match.");
  expect(router.replace).not.toHaveBeenCalled();
});

it("changes the starting password only when the new one is typed the same twice", async () => {
  api.changeLearnerPassword.mockResolvedValue(undefined);
  render(<ChangePasswordPage />, { wrapper });
  expect(screen.getByRole("heading", { name: "Hi Ada, choose your password" })).toBeTruthy();
  expect(screen.getByText(/Signed in as Ada Obi/)).toBeTruthy();
  const type = (label: string, value: string) =>
    fireEvent.change(screen.getByLabelText(label), { target: { value } });

  type("Password on your card", "obi");
  type("New password", "sunflower7");
  type("New password again", "sunflower8");
  fireEvent.click(screen.getByRole("button", { name: "Save and continue" }));
  const alertBox = await screen.findByRole("alert");
  expect(alertBox.textContent).toBe("The two new passwords are not the same.");
  expect(api.changeLearnerPassword).not.toHaveBeenCalled();

  type("New password again", "sunflower7");
  fireEvent.click(screen.getByRole("button", { name: "Save and continue" }));
  await waitFor(() => expect(refresh).toHaveBeenCalled());
  expect(api.changeLearnerPassword).toHaveBeenCalledWith("obi", "sunflower7");
});
