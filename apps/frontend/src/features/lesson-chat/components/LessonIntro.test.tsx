// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";

import { LessonIntro } from "./LessonIntro";

afterEach(cleanup);

const toMake = ["slide-deck", "lesson-note", "class-test", "exam-questions", "flashcards"].map((type) => ({
  type,
  label: type,
}));

it("says what to ask for, and offers the first few materials to make", () => {
  const onMake = vi.fn();
  render(<LessonIntro toMake={toMake} onMake={onMake} />);

  expect(screen.getByText("What should we work on?")).toBeTruthy();
  expect(screen.getAllByRole("button")).toHaveLength(4);
  expect(screen.getByText("Make lesson-note")).toBeTruthy();
  fireEvent.click(screen.getByTestId("intro-make-lesson-note"));
  expect(onMake).toHaveBeenCalledWith({ type: "lesson-note", label: "lesson-note" });
});

it("offers no materials when none can be made", () => {
  render(<LessonIntro toMake={[]} onMake={vi.fn()} />);
  expect(screen.queryAllByRole("button")).toHaveLength(0);
});
