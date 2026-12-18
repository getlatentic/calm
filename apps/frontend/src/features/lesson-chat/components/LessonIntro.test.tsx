// @vitest-environment jsdom
import { fireEvent, render, screen } from "@testing-library/react";
import { expect, it, vi } from "vitest";

import { LessonIntro, LessonSuggestions } from "./LessonIntro";

const toMake = ["slide-deck", "lesson-note", "class-test", "exam-questions", "flashcards"].map((type) => ({
  type,
  label: type,
}));

it("says what to ask for", () => {
  render(<LessonIntro />);
  expect(screen.getByText("What would you like to prepare?")).toBeTruthy();
});

it("offers the first few materials to make", () => {
  const onMake = vi.fn();
  render(<LessonSuggestions toMake={toMake} onMake={onMake} />);

  expect(screen.getByText("Or start with")).toBeTruthy();
  expect(screen.getAllByRole("button")).toHaveLength(4);
  expect(screen.getByText("Make lesson-note")).toBeTruthy();
  fireEvent.click(screen.getByTestId("intro-make-lesson-note"));
  expect(onMake).toHaveBeenCalledWith({ type: "lesson-note", label: "lesson-note" });
});

it("offers nothing when no material can be made", () => {
  render(<LessonSuggestions toMake={[]} onMake={vi.fn()} />);
  expect(screen.queryAllByRole("button")).toHaveLength(0);
  expect(screen.queryByText("Or start with")).toBeNull();
});
