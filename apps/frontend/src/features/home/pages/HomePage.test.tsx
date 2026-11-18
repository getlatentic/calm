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

it("says what CALM is and offers Google sign-in and the open data", () => {
  render(<HomePage />);

  expect(screen.getByRole("heading", { level: 1 }).textContent).toBe(
    "Aligned with the curriculum. Approved by the teacher.",
  );
  expect(screen.getByRole("button", { name: /Sign in with Google/ })).toBeTruthy();
  expect(screen.getByRole("link", { name: "Explore the open data" }).getAttribute("href")).toBe(
    "https://huggingface.co/collections/tosinamuda/calm-datasets",
  );
  expect(screen.queryByText(/access code/i)).toBeNull();
});

it("shows how one objective is carried, what the teacher approves, the study and the data", () => {
  render(<HomePage />);

  const thread = screen.getByRole("figure", { name: /One objective in every material/ });
  expect(
    within(thread).getAllByText("Convert improper fractions to mixed fractions and vice versa"),
  ).toHaveLength(4);
  for (const heading of [
    "One objective, from the plan to each learner",
    "You stay the teacher",
    "Built and tested in a Nigerian classroom",
    "The study's data is open",
  ]) {
    expect(screen.getByRole("heading", { level: 2, name: heading })).toBeTruthy();
  }
  const datasets = screen
    .getAllByRole("link")
    .map((link) => link.getAttribute("href"))
    .filter((href) => href?.startsWith("https://huggingface.co/datasets/"));
  expect(datasets).toEqual([
    "https://huggingface.co/datasets/tosinamuda/ng-jss1-math-curriculum",
    "https://huggingface.co/datasets/tosinamuda/ng-jss1-math-textbook-linkage",
    "https://huggingface.co/datasets/tosinamuda/ng-jss1-math-lesson-plans",
    "https://huggingface.co/datasets/tosinamuda/ng-jss1-math-alignment-ratings",
  ]);
});
