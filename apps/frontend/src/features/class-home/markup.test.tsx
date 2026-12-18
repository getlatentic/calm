// @vitest-environment jsdom
import { fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router";
import { expect, it, vi } from "vitest";

import { AskBox } from "./components/AskBox";
import { IdeaList } from "./components/IdeaList";
import { WaitingList } from "./components/WaitingList";
import { ClassHomePage } from "./pages/ClassHomePage";

const state = vi.hoisted(() => ({
  home: {},
}));
vi.mock("./hooks/useClassHome", () => ({ useClassHome: () => state.home }));
vi.mock("./hooks/useRecentChats", () => ({ useRecentChats: () => [] }));
vi.mock("./motion/useHomeExit", () => ({ useHomeExit: () => vi.fn() }));

const strip = (html: string) => html.replace(/\s(id|aria-controls|aria-labelledby|for|aria-describedby)="[^"]*"/g, "");
const inRouter = (ui: React.ReactElement) => render(<MemoryRouter>{ui}</MemoryRouter>);
const htmlOf = (ui: React.ReactElement) => {
  const view = inRouter(ui);
  const html = view.container.innerHTML;
  view.unmount();
  return html;
};

const week = { number: 4, title: "Fractions", id: "w4" };
const lesson = { id: "L1", title: "Equivalent fractions", weekNumber: 4 };
const ideas = [
  {
    key: "a",
    title: "Week 4 · Fractions",
    detail: "Write the lesson plan",
    href: "/a",
    making: "plan",
    lessonId: "L1",
    thisWeek: true,
  },
  {
    key: "b",
    title: "Week 5 · Decimals",
    detail: "Make the slides",
    href: "/b",
    making: "slide-deck",
    lessonId: "L2",
    thisWeek: false,
  },
];
const waiting = [{ key: "k", title: "Plan to review", detail: "Fractions", href: "/r" }];

it("home page and parts", () => {
  const out: string[] = [];
  state.home = { isLoading: true };
  out.push(strip(htmlOf(<ClassHomePage />)));
  state.home = {
    isLoading: false,
    classLabel: "JSS1 Gold",
    term: "First Term",
    settingsHref: "/app/settings",
    weeks: [],
    teachingWeek: week,
    shownWeek: week,
    materials: [],
    waiting,
    ideas,
  };
  out.push(strip(htmlOf(<ClassHomePage />)));
  state.home = {
    ...state.home,
    settingsHref: null,
    term: null,
    waiting: [],
    ideas: [],
    teachingWeek: null,
    shownLesson: lesson,
    shownWeek: null,
  };
  out.push(strip(htmlOf(<ClassHomePage />)));
  out.push(strip(htmlOf(<WaitingList items={waiting} />)));
  out.push(strip(htmlOf(<IdeaList ideas={ideas} leave={() => {}} />)));
  expect(out).toMatchSnapshot();
});

it("ask box outcomes", () => {
  const out: string[] = [];
  const view = inRouter(
    <AskBox
      focus={{ shownLesson: lesson, shownWeek: week as never, teachingWeek: week as never, weeks: [] }}
      leave={() => {}}
      materials={[]}
    />,
  );
  out.push(strip(view.container.innerHTML));
  fireEvent.click(screen.getByRole("button", { name: "Make it" }));
  out.push(strip(view.container.innerHTML));
  fireEvent.change(screen.getByLabelText("What do you want to make?"), { target: { value: "zzz qqq" } });
  fireEvent.click(screen.getByRole("button", { name: "Make it" }));
  out.push(strip(view.container.innerHTML));
  expect(out).toMatchSnapshot();
});
