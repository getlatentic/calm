// @vitest-environment jsdom
import { cleanup, render, screen, within } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";

import HomePage from "./HomePage";

vi.mock("@/shared/router", () => ({
  useRouter: () => ({ push: vi.fn(), replace: vi.fn() }),
  Link: ({
    href,
    children,
    className,
  }: {
    href: string;
    children: React.ReactNode;
    className?: string;
  }) => (
    <a href={href} className={className}>
      {children}
    </a>
  ),
}));
vi.mock("@/shared/hooks/useAuthMe", () => ({
  useAuthMe: () => ({ data: { role: "anonymous" } }),
  useRefreshAuthMe: () => vi.fn(),
}));
vi.mock("../motion/useLandingMotion", () => ({
  useLandingMotion: () => undefined,
}));
vi.mock("@/shared/auth/googleSignIn", () => ({
  googleSignInUrl: vi.fn(),
}));

afterEach(cleanup);

it("offers Google sign-in and the study", () => {
  render(<HomePage />);

  expect(screen.getByRole("heading", { level: 1 }).textContent).toBe(
    "Plan lessons faster with curriculum-aligned AI.",
  );
  expect(
    screen.getAllByRole("button", { name: /Sign in with Google/ }),
  ).toHaveLength(2);
  expect(
    screen.getByRole("link", { name: "See how it works" }).getAttribute("href"),
  ).toBe("#how-it-works");
  expect(
    screen.getByRole("link", { name: "Read the study" }).getAttribute("href"),
  ).toBe("/study");
  expect(screen.queryByText(/access code/i)).toBeNull();
});

it("walks one objective to each learner, with every step the teacher approves, and the study", () => {
  render(<HomePage />);

  const steps = screen.getAllByTestId("how-it-works-step");
  expect(
    steps.map(
      (step) => within(step).getByRole("heading", { level: 3 }).textContent,
    ),
  ).toEqual([
    "Pick an objective",
    "Make the lesson plan",
    "Review class materials",
    "Review learner notes",
  ]);
  expect(screen.getAllByText("You approve")).toHaveLength(3);
  for (const heading of [
    "How CALM works",
    "A note for each learner",
    "Tested and evaluated by experts",
  ]) {
    expect(
      screen.getByRole("heading", { level: 2, name: heading }),
    ).toBeTruthy();
  }
  expect(
    screen.getByRole("link", { name: /Open data/ }).getAttribute("target"),
  ).toBe("_blank");
  expect(
    screen.getAllByTestId("criterion-score").map((row) => row.textContent),
  ).toEqual([
    "Matches the curriculum objective92.1%",
    "Follows the teacher's lesson plan87.4%",
    "Instructional quality92.8%",
  ]);
});
