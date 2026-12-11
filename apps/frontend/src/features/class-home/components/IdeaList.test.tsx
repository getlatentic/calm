// @vitest-environment jsdom
import { fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router";
import { expect, it, vi } from "vitest";

import { lessonChatAsking } from "@/features/agent-chat/lib/chatPaths";

import { IdeaList } from "./IdeaList";

const idea = (making: string) => ({
  key: making,
  title: "Week 10 · Rounding",
  detail: making === "plan" ? "Write the lesson plan" : "Make the slides",
  href: lessonChatAsking(
    "L-1",
    making === "plan" ? "Write the lesson plan for Rounding" : "Make the slides for Rounding",
  ),
  making,
  lessonId: "L-1",
  thisWeek: true,
});

it("an idea opens the lesson's chat, asking it in her words", () => {
  const leave = vi.fn();
  render(
    <MemoryRouter>
      <IdeaList ideas={[idea("plan"), idea("slide-deck")]} leave={leave} />
    </MemoryRouter>,
  );
  expect(screen.getByRole("heading", { name: "From your scheme of work" })).toBeTruthy();

  fireEvent.click(screen.getByText("Write the lesson plan"));
  expect(leave).toHaveBeenCalledWith(lessonChatAsking("L-1", "Write the lesson plan for Rounding"));

  fireEvent.click(screen.getByText("Make the slides"));
  expect(leave).toHaveBeenCalledWith(lessonChatAsking("L-1", "Make the slides for Rounding"));
});
