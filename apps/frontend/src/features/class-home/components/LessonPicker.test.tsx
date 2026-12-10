// @vitest-environment jsdom
import { fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter, useLocation } from "react-router";
import { expect, it } from "vitest";

import type { WeekRow } from "@/features/class-landing/lib/weeks";

import { LessonPicker } from "./LessonPicker";

const week = (number: number): WeekRow => ({
  id: `w${number}`,
  number,
  title: `Topic ${number}`,
  startsOn: null,
  current: number === 1,
  waiting: 0,
  lessons: [
    { id: `w${number}-a`, title: `Lesson ${number}a`, waiting: null },
    { id: `w${number}-b`, title: `Lesson ${number}b`, waiting: null },
  ],
});

const WEEKS = [week(1), week(2), week(3)];
const SHOWN = { id: "w1-a", title: "Lesson 1a", weekNumber: 1 };

function Address() {
  const { pathname, search } = useLocation();
  return <output data-testid="address">{pathname + search}</output>;
}

function renderPicker() {
  render(
    <MemoryRouter initialEntries={["/app/home"]}>
      <LessonPicker shownLesson={SHOWN} teachingWeek={WEEKS[0]} weeks={WEEKS} />
      <Address />
    </MemoryRouter>,
  );
  fireEvent.click(screen.getByRole("button", { name: "Lesson: Week 1 · Lesson 1a. Change lesson" }));
}

it("lists each week's lessons under the week, and marks the week being taught", async () => {
  renderPicker();
  const teaching = await screen.findByText("Week 1 · Topic 1");
  expect(teaching.parentElement?.textContent).toContain("This week");
  expect(screen.getByRole("menuitemradio", { name: "Lesson 3b" })).toBeTruthy();
});

it("switches to the lesson the teacher picks, and to its week", async () => {
  renderPicker();
  fireEvent.click(await screen.findByRole("menuitemradio", { name: "Lesson 3b" }));
  expect(screen.getByTestId("address").textContent).toBe("/app/home?week=3&lesson=w3-b");
});

it("needs no lesson in the address for a week's first lesson", async () => {
  renderPicker();
  fireEvent.click(await screen.findByRole("menuitemradio", { name: "Lesson 2a" }));
  expect(screen.getByTestId("address").textContent).toBe("/app/home?week=2");
});
