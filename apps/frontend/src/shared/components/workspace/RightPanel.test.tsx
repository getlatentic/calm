// @vitest-environment jsdom
import {
  act,
  fireEvent,
  render,
  screen,
} from "@testing-library/react";
import { expect, it } from "vitest";

import { OPEN_AGENT_EVENT, RightPanel } from "./RightPanel";


/** On screen: there, and not in a tab that is hidden. */
const visible = (text: string): boolean => {
  const found = screen.queryByText(text);
  return found !== null && !found.matches("[hidden], [hidden] *");
};

const ITEMS = [
  {
    id: "a",
    title: "Approve the plan?",
    actions: <button type="button">Approve</button>,
  },
  { id: "b", title: "Class test" },
];

it("opens on the agent unless the page is a decision", () => {
  render(<RightPanel agent={<p>Ask me anything</p>} needs={ITEMS} />);

  expect(visible("Ask me anything")).toBe(true);
  expect(visible("Approve the plan?")).toBe(false);
});

it("opens on needs-you for a decision page and counts what is waiting", () => {
  render(
    <RightPanel
      agent={<p>Ask me anything</p>}
      defaultTab="needs"
      needs={ITEMS}
    />,
  );

  expect(
    screen
      .getByRole("tab", { name: "Needs you · 2" })
      .getAttribute("aria-selected"),
  ).toBe("true");
  expect(screen.getByRole("button", { name: "Approve" })).toBeTruthy();
});

it("keeps both tabs, in the same order, when nothing is waiting", () => {
  render(<RightPanel agent={<p>Chat</p>} defaultTab="needs" needs={[]} />);

  expect(screen.getAllByRole("tab").map((tab) => tab.textContent)).toEqual([
    "Agent",
    "Needs you",
  ]);
  expect(screen.getByText("Nothing is waiting for you here.")).toBeTruthy();
});

it("switches tabs without losing the other tab's content", () => {
  render(<RightPanel agent={<p>Chat</p>} defaultTab="needs" needs={ITEMS} />);

  fireEvent.click(screen.getByRole("tab", { name: "Agent" }));
  expect(screen.getByText("Chat")).toBeTruthy();

  fireEvent.click(screen.getByRole("tab", { name: "Needs you · 2" }));
  expect(screen.getByText("Class test")).toBeTruthy();
});

it("lets a decision send the teacher to the agent", () => {
  const item = {
    id: "a",
    title: "Approve the plan?",
    actions: ({ openAgent }: { openAgent: () => void }) => (
      <button type="button" onClick={openAgent}>
        Ask for changes
      </button>
    ),
  };
  render(<RightPanel agent={<p>Chat</p>} defaultTab="needs" needs={[item]} />);

  fireEvent.click(screen.getByRole("button", { name: "Ask for changes" }));

  expect(screen.getByText("Chat")).toBeTruthy();
});

it("brings the agent forward when asked from the page", () => {
  render(
    <RightPanel
      agent={<p>Ask me anything</p>}
      defaultTab="needs"
      needs={ITEMS}
    />,
  );
  expect(visible("Ask me anything")).toBe(false);

  act(() => {
    window.dispatchEvent(new Event(OPEN_AGENT_EVENT));
  });

  expect(visible("Ask me anything")).toBe(true);
});

it("keeps the agent's tab mounted while it is not shown, so its chat keeps what it has", () => {
  render(
    <RightPanel
      agent={<p>Ask me anything</p>}
      defaultTab="needs"
      needs={ITEMS}
    />,
  );

  expect(screen.getByText("Ask me anything")).toBeTruthy();
});
