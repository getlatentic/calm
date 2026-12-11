// @vitest-environment jsdom
import { render, screen } from "@testing-library/react";
import { expect, it } from "vitest";

import { AppProviders } from "@/shared/testing/AppProviders";

import { LiveWork } from "./LiveWork";

it("draws what the agent says and does as the chat does, under the title it is given", () => {
  render(
    <LiveWork
      events={[
        { id: 1, kind: "start", data: {} },
        {
          id: 2,
          kind: "agent_text",
          data: { part_id: "t", text: "Reading the lesson." },
        },
        {
          id: 3,
          kind: "tool",
          data: { tool: "read_draft", status: "completed" },
        },
      ]}
      footer="It takes a few minutes."
      title="The agent is writing the class test"
    />,
    { wrapper: AppProviders },
  );

  expect(screen.getByText("The agent is writing the class test")).toBeTruthy();
  expect(screen.getByText("Working on it")).toBeTruthy();
  expect(screen.getByText("Read the draft back")).toBeTruthy();
  expect(screen.getByText("It takes a few minutes.")).toBeTruthy();
});

it("says the agent is starting before it has done anything", () => {
  render(<LiveWork events={[]} footer="Wait." title="Writing" />, { wrapper: AppProviders });

  expect(screen.getByText("Starting the agent…")).toBeTruthy();
});
