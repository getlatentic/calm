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
  title: making === "plan" ? "Plan this week's lesson" : "Make the slides",
  detail: "Rounding",
  href: making === "plan" ? "/app/lessons/L-1/chat" : "/app/lessons/L-1",
  making,
  lessonId: "L-1",
  thisWeek: true,
});

it("a plan idea is said in the lesson's chat as her words, and leaves Home its way", () => {
  const leave = vi.fn();
  render(
    <MemoryRouter>
      <IdeaList ideas={[idea("plan"), idea("slide-deck")]} leave={leave} />
    </MemoryRouter>,
  );

  fireEvent.click(screen.getByText("Plan this week's lesson"));

  expect(leave).toHaveBeenCalledWith("/app/lessons/L-1/chat");
  expect(readAsk("L-1")).toEqual({ text: "Plan this week's lesson: Rounding", start: true });
});
