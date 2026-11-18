// @vitest-environment jsdom
import { cleanup, render, screen, within } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";

import HomePage from "./HomePage";

vi.mock("@/shared/router", () => ({
  useRouter: () => ({ push: vi.fn(), replace: vi.fn() }),
  Link: ({ href, children, className }: { href: string; children: React.ReactNode; className?: string }) => (
    <a href={href} className={className}>
      {children}
    </a>
  ),
}));
vi.mock("@/shared/hooks/useAuthMe", () => ({
  useAuthMe: () => ({ data: { role: "anonymous" } }),
  useRefreshAuthMe: () => vi.fn(),
}));
vi.mock("@/shared/auth/googleSignIn", () => ({
  prepareGoogleSignIn: vi.fn(),
  googleIdToken: vi.fn(),
}));

afterEach(cleanup);

it("offers Google sign-in and the study", () => {
  render(<HomePage />);

  expect(screen.getByRole("heading", { level: 1 }).textContent).toBe(
    "Aligned with the curriculum. Approved by the teacher.",
  );
  expect(screen.getByRole("button", { name: /Sign in with Google/ })).toBeTruthy();
  const studyLinks = screen.getAllByRole("link", { name: "Explore the study" });
  expect(studyLinks.map((link) => link.getAttribute("href"))).toEqual(["/study", "/study"]);
  expect(screen.queryByText(/access code/i)).toBeNull();
});

it("shows how one objective is carried, what the teacher approves and the study", () => {
  render(<HomePage />);

  const thread = screen.getByRole("figure", { name: /One objective in every material/ });
  expect(
    within(thread).getAllByText("Convert improper fractions to mixed fractions and vice versa"),
  ).toHaveLength(4);
  for (const heading of [
    "One objective, from the plan to each learner",
    "You stay the teacher",
    "Built and tested in a Nigerian classroom",
  ]) {
    expect(screen.getByRole("heading", { level: 2, name: heading })).toBeTruthy();
  }
});
