// @vitest-environment jsdom
import { fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router";
import { expect, it, vi } from "vitest";

import type { WeekRow } from "@/features/class-landing/lib/weeks";

import { lessonChatAsking } from "@/features/agent-chat/lib/chatPaths";
import { draftingAt } from "@/features/class-home/lib/homeAsk";

import { AskBox } from "./AskBox";

const WEEK: WeekRow = {
  id: "w1",
  number: 1,
  title: "Whole Numbers",
  startsOn: null,
  current: true,
  waiting: 0,
  lessons: [
    { id: "L1", title: "Millions and billions" },
    { id: "L2", title: "Trillions" },
  ] as WeekRow["lessons"],
};
const SLIDES = [{ type: "slide-deck", label: "Slides" }] as never;
const FOCUS = {
  shownLesson: { id: "L1", title: "Millions and billions", weekNumber: 1 },
  shownWeek: WEEK,
  teachingWeek: WEEK,
  weeks: [WEEK],
};

function arrive(href: string) {
  const leave = vi.fn();
  render(
    <MemoryRouter initialEntries={[href]}>
      <AskBox focus={FOCUS} leave={leave} materials={SLIDES} />
    </MemoryRouter>,
  );
  return leave;
}

function ask(text: string) {
  const leave = vi.fn();
  render(
    <MemoryRouter>
      <AskBox focus={FOCUS} leave={leave} materials={SLIDES} />
    </MemoryRouter>,
  );
  fireEvent.change(screen.getByLabelText("What do you want to make?"), { target: { value: text } });
  fireEvent.click(screen.getByRole("button", { name: "Make it" }));
  return leave;
}

it("Make it opens the lesson the ask names, carrying the words to its chat", () => {
  const leave = ask("slides for millions and billions");

  expect(leave).toHaveBeenCalledWith(lessonChatAsking("L1", "slides for millions and billions"));
});

it("Make it opens the lesson the box names when the ask names no topic, without asking which", () => {
  const leave = ask("CREATE A LESSON SLIDE FOR ME");

  expect(leave).toHaveBeenCalledWith(lessonChatAsking("L1", "CREATE A LESSON SLIDE FOR ME"));
});

it("keeps words typed before Home opened in the box, unsent, beside the lesson", () => {
  const leave = arrive(draftingAt("/app/home", "a class test on"));

  expect(leave).not.toHaveBeenCalled();
  expect((screen.getByLabelText("What do you want to make?") as HTMLTextAreaElement).value).toBe("a class test on");
  expect(screen.getByTestId("home-lesson").textContent).toContain("Week 1 · Millions and billions");
});
