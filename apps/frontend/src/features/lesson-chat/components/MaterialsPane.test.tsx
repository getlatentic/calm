// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router";
import { afterEach, expect, it, vi } from "vitest";

import type { Material } from "../lib/attachments";
import { MaterialsPane } from "./MaterialsPane";

const approve = vi.hoisted(() => vi.fn());

vi.mock("@/features/mcp-app/McpAppView", () => ({
  McpAppView: ({ input }: { input: { version: number } }) => <div data-testid="frame">v{input.version}</div>,
}));
vi.mock("@/features/content/hooks/useContent", () => ({
  useApproveContent: () => ({ mutate: approve, isPending: false, variables: undefined }),
}));
vi.mock("../hooks/useLessonMaterials", () => ({
  useVersions: () => ({
    isLoading: false,
    data: {
      approved: 1,
      versions: [
        { number: 1, based_on: null, created_at: null, created_by: null, chat_id: null, summary: null, left_out: [] },
        { number: 2, based_on: 1, created_at: null, created_by: null, chat_id: "RVT-b", summary: null, left_out: [] },
      ],
    },
  }),
}));

afterEach(cleanup);

const deck: Material = {
  contentId: "AT-1",
  type: "slide-deck",
  label: "Slides",
  approvedVersion: 1,
  newestVersion: 2,
  status: "pending",
};

const pane = (open: { contentId: string; version: number } | null, over: object = {}) =>
  render(
    <MemoryRouter>
      <MaterialsPane
        materials={[deck]}
        isLoading={false}
        open={open}
        chatNameOf={(id) => (id === "RVT-b" ? "Second chat" : null)}
        onOpen={vi.fn()}
        onClose={vi.fn()}
        onChange={vi.fn()}
        {...over}
      />
    </MemoryRouter>,
  );

it("opens a material at its newest version from the list", () => {
  const onOpen = vi.fn();
  pane(null, { onOpen });

  fireEvent.click(screen.getByTestId("open-AT-1"));

  expect(onOpen).toHaveBeenCalledWith("AT-1", 2);
});

it("shows the open version's page, approves exactly that version, and names the chat that made each", () => {
  pane({ contentId: "AT-1", version: 2 });

  expect(screen.getByTestId("frame").textContent).toBe("v2");
  expect(screen.getByText("Version 2 of 2")).toBeTruthy();
  fireEvent.click(screen.getByTestId("approve-open"));
  expect(approve).toHaveBeenCalledWith(2);
  expect(screen.getByText(/Second chat/)).toBeTruthy();
});

it("goes back to the list, and opens another version from its row", () => {
  const onClose = vi.fn();
  const onOpen = vi.fn();
  pane({ contentId: "AT-1", version: 2 }, { onClose, onOpen });

  fireEvent.click(screen.getByText("Materials"));
  fireEvent.click(screen.getAllByText("Open")[0]);

  expect(onClose).toHaveBeenCalled();
  expect(onOpen).toHaveBeenCalledWith("AT-1", 1);
});
