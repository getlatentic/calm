// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router";
import { afterEach, expect, it, vi } from "vitest";

import { AskBox } from "./components/AskBox";
import { IdeaList } from "./components/IdeaList";
import { WaitingList } from "./components/WaitingList";
import { ClassHomePage } from "./pages/ClassHomePage";

const state = vi.hoisted(() => ({
  home: {},
}));
vi.mock("./hooks/useClassHome", () => ({ useClassHome: () => state.home }));
vi.mock("./motion/useHomeExit", () => ({ useHomeExit: () => vi.fn() }));

afterEach(cleanup);
const strip = (html: string) => html.replace(/\s(id|aria-controls|aria-labelledby|for|aria-describedby)="[^"]*"/g, "");
const inRouter = (ui: React.ReactElement) => render(<MemoryRouter>{ui}</MemoryRouter>);

const week = { number: 4, title: "Fractions", id: "w4" };
const ideas = [
  { key: "a", title: "Week 4 · Fractions", detail: "Write the lesson plan", said: "x", href: "/a", making: "plan", lessonId: "L1", thisWeek: true },
  { key: "b", title: "Week 5 · Decimals", detail: "Make the slides", said: "y", href: "/b", making: "slide-deck", lessonId: "L2", thisWeek: false },
];
const waiting = [{ key: "k", title: "Plan to review", detail: "Fractions", href: "/r" }];

it("home page and parts", () => {
  const out: string[] = [];
  state.home = { isLoading: true };
  out.push(strip(inRouter(<ClassHomePage />).container.innerHTML));
  cleanup();
  state.home = {
    isLoading: false,
    classLabel: "JSS1 Gold",
    term: "First Term",
    settingsHref: "/app/settings",
    weeks: [],
    teachingWeek: week,
    materials: [],
    waiting,
    ideas,
  };
  out.push(strip(inRouter(<ClassHomePage />).container.innerHTML));
  cleanup();
  state.home = { ...state.home, settingsHref: null, term: null, waiting: [], ideas: [], teachingWeek: null };
  out.push(strip(inRouter(<ClassHomePage />).container.innerHTML));
  cleanup();
  out.push(strip(inRouter(<WaitingList items={waiting} />).container.innerHTML));
  cleanup();
  out.push(strip(inRouter(<IdeaList ideas={ideas} leave={() => {}} />).container.innerHTML));
  expect(out).toMatchSnapshot();
});

it("ask box outcomes", () => {
  const out: string[] = [];
  const view = inRouter(<AskBox weeks={[]} teachingWeek={week as never} materials={[]} leave={() => {}} />);
  out.push(strip(view.container.innerHTML));
  fireEvent.click(screen.getByRole("button", { name: "Make it" }));
  out.push(strip(view.container.innerHTML));
  fireEvent.change(screen.getByLabelText("What do you want to make?"), { target: { value: "zzz qqq" } });
  fireEvent.click(screen.getByRole("button", { name: "Make it" }));
  out.push(strip(view.container.innerHTML));
  expect(out).toMatchSnapshot();
});
