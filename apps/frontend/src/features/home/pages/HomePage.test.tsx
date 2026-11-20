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
  googleSignInUrl: vi.fn(),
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

it("walks one objective to each learner, with every step the teacher approves, and the study", () => {
  render(<HomePage />);

  const steps = screen.getAllByTestId("how-it-works-step");
  expect(steps.map((step) => within(step).getByRole("heading", { level: 3 }).textContent)).toEqual([
    "Curriculum objective",
    "Lesson plan",
    "Class materials",
    "Learner notes",
  ]);
  expect(screen.getAllByText("You approve")).toHaveLength(3);
  for (const heading of [
    "One objective, from the plan to each learner",
    "A note for each learner",
    "Tested in a Nigerian classroom",
  ]) {
    expect(screen.getByRole("heading", { level: 2, name: heading })).toBeTruthy();
  }
  expect(screen.getByRole("link", { name: /Open data/ }).getAttribute("target")).toBe("_blank");
});
