// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, expect, it } from "vitest";

import { ReviewNoteSection } from "@/shared/types/review-note";

import { ReviewNoteTabs } from "./ReviewNoteTabs";

afterEach(cleanup);

const section = (
  id: string,
  title: string,
  text: string,
): ReviewNoteSection => ({
  step_id: id,
  title,
  blocks: [{ id: `${id}:b0`, type: "explanation", content: text }],
});

it("shows one section at a time and moves to the one a tab names", () => {
  render(
    <ReviewNoteTabs
      sections={[
        section("s1", "Place value", "First section text."),
        section("s2", "Rounding", "Second section text."),
      ]}
    />,
  );

  expect(screen.getByText("First section text.")).toBeTruthy();
  expect(screen.queryByText("Second section text.")).toBeNull();

  fireEvent.click(screen.getByRole("tab", { name: /Rounding/ }));

  expect(screen.getByText("Second section text.")).toBeTruthy();
  expect(screen.queryByText("First section text.")).toBeNull();
  expect(
    screen.getByRole("tab", { name: /Rounding/ }).getAttribute("aria-selected"),
  ).toBe("true");
});

it("has no tabs for a note of one section", () => {
  render(<ReviewNoteTabs sections={[section("s1", "Only", "Just this.")]} />);

  expect(screen.queryByRole("tablist")).toBeNull();
  expect(screen.getByText("Just this.")).toBeTruthy();
});
