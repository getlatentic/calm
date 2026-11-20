// @vitest-environment jsdom
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";

import StudyPage from "./StudyPage";

vi.mock("@/shared/router", () => ({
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
vi.mock("../api", () => ({
  listStudyStories: async () => [
    {
      experiment_id: "e-4",
      lesson_title: "Mixed fractions",
      term: "First Term",
      week: 4,
    },
  ],
}));

afterEach(cleanup);

function renderPage() {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  render(
    <QueryClientProvider client={client}>
      <StudyPage />
    </QueryClientProvider>,
  );
}

it("links each lesson's story and the four datasets", async () => {
  renderPage();

  const story = await screen.findByRole("link", { name: /Mixed fractions/ });
  expect(story.getAttribute("href")).toBe("/study/stories/e-4");
  expect(story.textContent).toContain("First Term · Week 4");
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
