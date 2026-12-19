// @vitest-environment jsdom
import { fireEvent, render, screen } from "@testing-library/react";
import { beforeEach, expect, it, vi } from "vitest";

import { ChatLayout, useShowChat } from "./ChatLayout";

const media = vi.hoisted(() => ({ wide: false }));
vi.mock("@/shared/hooks/useMediaQuery", () => ({ LG_UP: "lg", useMediaQuery: () => media.wide }));
vi.mock("@/shared/components/workspace/panelWidth", () => ({
  useStoredWidth: () => [370, () => undefined],
}));
vi.mock("../motion/useChatEntrance", () => ({ useChatEntrance: () => undefined }));
vi.mock("../motion/usePaneEntrance", () => ({ usePaneEntrance: () => undefined }));

function AskFromPane() {
  const showChat = useShowChat();
  return (
    <button type="button" onClick={() => showChat?.()}>
      Ask from the pane
    </button>
  );
}

function renderLayout() {
  render(
    <ChatLayout
      arriving={false}
      chat={{ composer: <p>composer</p>, thread: <p>thread</p> }}
      pane={{ content: <AskFromPane />, label: "Lesson", status: null }}
    />,
  );
}

beforeEach(() => {
  media.wide = false;
});

it("brings the chat tab back when the pane asks, on a phone where they are tabs", () => {
  renderLayout();
  fireEvent.click(screen.getByRole("tab", { name: "Lesson" }));
  expect(screen.getByRole("tab", { name: "Lesson" }).getAttribute("aria-selected")).toBe("true");

  fireEvent.click(screen.getByText("Ask from the pane"));

  expect(screen.getByRole("tab", { name: "Chat" }).getAttribute("aria-selected")).toBe("true");
});

it("offers no way to switch where the chat and pane are side by side", () => {
  media.wide = true;
  renderLayout();

  expect(screen.queryByRole("tab")).toBeNull();
  expect(() => fireEvent.click(screen.getByText("Ask from the pane"))).not.toThrow();
});
