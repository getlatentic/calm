// @vitest-environment jsdom
import { fireEvent, render, screen } from "@testing-library/react";
import { expect, it, vi } from "vitest";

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
  render(<ChatTranscript content={{ nameOf, onOpen, sizeOf }} queued={[]} transcript={transcript} />);

  fireEvent.click(screen.getByTestId("open-material"));

  expect(onOpen).toHaveBeenCalledWith("AT-1", 3);
  expect(screen.getByTestId("open-material").textContent).toBe("Slides12 slides ›");
  expect(screen.getByTestId("frame").textContent).toBe("choose_version");
  expect(screen.getByText("Slides v2")).toBeTruthy();
});

it("draws the content itself when the page has nowhere to open it", () => {
  render(<ChatTranscript content={{ nameOf }} queued={[]} transcript={transcript} />);

  expect(screen.queryByTestId("open-material")).toBeNull();
  expect(screen.getAllByTestId("frame").map((f) => f.textContent)).toEqual(["choose_version"]);
});

it("draws the latest content with the page its type is read in, at the version it names", () => {
  const latest: Transcript = {
    ...empty,
    lines: [{ id: "e1", from: "view", tool: "show_content", input: { content_id: "AT-1", version: 3 }, version: 3 }],
  };
  render(<ChatTranscript queued={[]} transcript={latest} />);

  expect(screen.getByTestId("page").textContent).toBe("AT-1 v3");
  expect(screen.queryByTestId("frame")).toBeNull();
});
