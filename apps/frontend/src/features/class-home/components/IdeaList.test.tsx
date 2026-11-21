// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router";
import { afterEach, beforeEach, expect, it, vi } from "vitest";

import { readAsk } from "@/features/agent-chat/lib/chatRequest";

import { IdeaList } from "./IdeaList";

beforeEach(() => sessionStorage.clear());
afterEach(cleanup);

const idea = (making: string) => ({
  key: making,
  title: "Week 10 · Rounding",
  detail: making === "plan" ? "Write the lesson plan" : "Make the slides",
  said: making === "plan" ? "Write the lesson plan for Rounding" : "Make the slides for Rounding",
  href: making === "plan" ? "/app/lessons/L-1/chat" : "/app/lessons/L-1/chat/slide-deck",
  making,
  lessonId: "L-1",
  thisWeek: true,
});

it("an idea is said in the lesson's chat about it as her words, and leaves Home its way", () => {
  const leave = vi.fn();
  render(
    <MemoryRouter>
      <IdeaList ideas={[idea("plan"), idea("slide-deck")]} leave={leave} />
    </MemoryRouter>,
  );
  expect(screen.getByRole("heading", { name: "From your scheme of work" })).toBeTruthy();

  fireEvent.click(screen.getByText("Write the lesson plan"));
  expect(leave).toHaveBeenCalledWith("/app/lessons/L-1/chat");
  expect(readAsk("L-1")).toEqual({ text: "Write the lesson plan for Rounding", start: true });

  fireEvent.click(screen.getByText("Make the slides"));
  expect(leave).toHaveBeenCalledWith("/app/lessons/L-1/chat/slide-deck");
  expect(readAsk("L-1", "slide-deck")).toEqual({ text: "Make the slides for Rounding", start: true });
});
