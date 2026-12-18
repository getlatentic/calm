// @vitest-environment jsdom
import { fireEvent, render, screen } from "@testing-library/react";
import { expect, it, vi } from "vitest";

import { AppProviders } from "@/shared/testing/AppProviders";

import { ChatTranscript } from "./ChatTranscript";
import { empty, type Transcript } from "./transcript";

vi.mock("@/features/mcp-app/McpAppView", () => ({
  McpAppView: ({ tool }: { tool: string }) => <div data-testid="frame">{tool}</div>,
}));

vi.mock("@/features/content/components/ContentAtVersion", () => ({
  ContentAtVersion: ({ contentId, version }: { contentId: string; version: null | number }) => (
    <div data-testid="page">
      {contentId} v{String(version)}
    </div>
  ),
}));

const transcript: Transcript = {
  ...empty,
  lines: [
    { id: "e1", from: "teacher", text: "Shorter.", attached: [{ contentId: "AT-1", version: 2 }] },
    { id: "e2", from: "view", tool: "show_content", input: { content_id: "AT-1", version: 3 }, version: 3 },
    { id: "e3", from: "view", tool: "choose_version", input: { content_id: "AT-1" }, version: null },
  ],
};
const nameOf = (id: string) => (id === "AT-1" ? "Slides" : undefined);

it("draws content as a link that opens it, and keeps the picker as a page", () => {
  const onOpen = vi.fn();
  const sizeOf = () => "12 slides";
  render(<ChatTranscript content={{ nameOf, onOpen, sizeOf }} queued={[]} transcript={transcript} />, {
    wrapper: AppProviders,
  });

  fireEvent.click(screen.getByTestId("open-material"));

  expect(onOpen).toHaveBeenCalledWith("AT-1", 3);
  expect(screen.getByTestId("open-material").textContent).toBe("Slides12 slides ›");
  expect(screen.getByTestId("frame").textContent).toBe("choose_version");
  expect(screen.getByText("Slides v2")).toBeTruthy();
});

it("draws the content itself when the page has nowhere to open it", () => {
  render(<ChatTranscript content={{ nameOf }} queued={[]} transcript={transcript} />, { wrapper: AppProviders });

  expect(screen.queryByTestId("open-material")).toBeNull();
  expect(screen.getAllByTestId("frame").map((f) => f.textContent)).toEqual(["choose_version"]);
});

it("draws the latest content with the page its type is read in, at the version it names", () => {
  const latest: Transcript = {
    ...empty,
    lines: [{ id: "e1", from: "view", tool: "show_content", input: { content_id: "AT-1", version: 3 }, version: 3 }],
  };
  render(<ChatTranscript queued={[]} transcript={latest} />, { wrapper: AppProviders });

  expect(screen.getByTestId("page").textContent).toBe("AT-1 v3");
  expect(screen.queryByTestId("frame")).toBeNull();
});

it("turns the agent's link to saved content into a button that opens it beside the chat", () => {
  const onOpen = vi.fn();
  const said: Transcript = {
    ...empty,
    lines: [{ id: "a1", from: "agent", text: "The slides are ready: [open them](sandbox:content://AT-9)." }],
  };
  render(<ChatTranscript content={{ onOpen }} queued={[]} transcript={said} />, { wrapper: AppProviders });

  fireEvent.click(screen.getByRole("button", { name: "open them" }));

  expect(onOpen).toHaveBeenCalledWith("AT-9", null);
});

it("says what the agent is doing as one status line in the replies' column, not a centred note", () => {
  const working: Transcript = {
    ...empty,
    working: true,
    lines: [{ id: "e1", from: "teacher", text: "Make the lesson plan.", attached: [] }],
  };
  render(<ChatTranscript activity="status" queued={[]} transcript={working} />, { wrapper: AppProviders });

  const status = screen.getByRole("status");
  expect(status.textContent).toBe("Thinking…");
  expect(status.className).not.toContain("text-center");
});

it("names the part the agent is writing while it writes it", () => {
  const writing: Transcript = {
    ...empty,
    working: true,
    workingOn: { tool: "add_part", unit: "jss1-math-po02" },
    lines: [{ id: "e1", from: "teacher", text: "Make the lesson plan.", attached: [] }],
  };
  render(<ChatTranscript activity="status" queued={[]} transcript={writing} />, { wrapper: AppProviders });

  expect(screen.getByRole("status").textContent).toBe("Writing objective 2's part…");
});

it("shows the agent's muted lines in one block, not one block each", () => {
  const done: Transcript = {
    ...empty,
    lines: [
      { id: "e1", from: "teacher", text: "Make it.", attached: [] },
      { id: "e2", from: "agent", text: "Let me start the plan.", minor: true },
      { id: "e3", from: "agent", text: "Let me write the part again.", minor: true },
      { id: "e4", from: "agent", text: "The plan is saved." },
    ],
  };
  render(<ChatTranscript activity="status" queued={[]} transcript={done} />, { wrapper: AppProviders });

  const lines = screen.getAllByRole("listitem");
  expect(lines).toHaveLength(3);
  expect(lines[1].textContent).toContain("Let me start the plan.");
  expect(lines[1].textContent).toContain("Let me write the part again.");
});
