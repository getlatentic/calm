// @vitest-environment jsdom
import { fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter, useLocation } from "react-router";
import { expect, it } from "vitest";

import type { WeekRow } from "@/features/class-landing/lib/weeks";

import { WeekPicker } from "./WeekPicker";

const week = (number: number): WeekRow => ({
  id: `w${number}`,
  number,
  title: `Topic ${number}`,
  startsOn: null,
  current: number === 1,
  waiting: 0,
  lessons: [],
});

const WEEKS = [week(1), week(2), week(3)];

function Address() {
  const { pathname, search } = useLocation();
  return <output data-testid="address">{pathname + search}</output>;
}

it("switches Home to the week the teacher picks, and marks the week being taught", async () => {
  render(
    <MemoryRouter initialEntries={["/app/home"]}>
      <WeekPicker shownWeek={WEEKS[0]} teachingWeek={WEEKS[0]} weeks={WEEKS} />
      <Address />
    </MemoryRouter>,
  );

  fireEvent.click(screen.getByRole("button", { name: "Week shown: Week 1 · Topic 1. Change week" }));
  const teaching = await screen.findByRole("menuitemradio", { name: /Week 1 · Topic 1/ });
  expect(teaching.textContent).toContain("This week");
  fireEvent.click(screen.getByRole("menuitemradio", { name: /Week 3 · Topic 3/ }));

  expect(screen.getByTestId("address").textContent).toBe("/app/home?week=3");
});
