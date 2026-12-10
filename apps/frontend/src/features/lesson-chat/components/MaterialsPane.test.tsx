import type { ComponentProps } from "react";

// @vitest-environment jsdom
import { fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router";
import { expect, it, vi } from "vitest";

import type { Material } from "../lib/attachments";

import { MaterialsPane } from "./MaterialsPane";

const approve = vi.hoisted(() => vi.fn());

vi.mock("@/features/content/components/ContentAtVersion", () => ({
  ContentAtVersion: ({ version }: { version: number }) => <div data-testid="frame">slide-deck v{version}</div>,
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

const deck: Material = {
  contentId: "AT-1",
  type: "slide-deck",
  label: "Slides",
  approvedVersion: 1,
  newestVersion: 2,
  status: "pending",
};

type PaneInputs = ComponentProps<typeof MaterialsPane>["navigate"] &
  ComponentProps<typeof MaterialsPane>["shown"];

const pane = (open: null | { contentId: string; version: number }, over: Partial<PaneInputs> = {}) => {
  const inputs: PaneInputs = {
    materials: [deck],
    isLoading: false,
    open,
    chatNameOf: (id) => (id === "RVT-b" ? "Second chat" : null),
    onOpen: vi.fn(),
    onClose: vi.fn(),
    onChange: vi.fn(),
    ...over,
  };
  return render(
    <MemoryRouter>
      <MaterialsPane
        board={<p>The board</p>}
        navigate={{
          chatNameOf: inputs.chatNameOf,
          onOpen: inputs.onOpen,
          onClose: inputs.onClose,
          onChange: inputs.onChange,
        }}
        shown={{ materials: inputs.materials, isLoading: inputs.isLoading, open: inputs.open }}
      />
    </MemoryRouter>,
  );
};

it("shows the lesson board while no material is open", () => {
  pane(null);

  expect(screen.getByText("The board")).toBeTruthy();
});

it("shows the open version's page, approves exactly that version, and names the chat that made each", () => {
  pane({ contentId: "AT-1", version: 2 });

  expect(screen.getByTestId("frame").textContent).toBe("slide-deck v2");
  expect(screen.getByText("Version 2 of 2")).toBeTruthy();
  fireEvent.click(screen.getByTestId("approve-open"));
  expect(approve).toHaveBeenCalledWith(2);
  expect(screen.getByText(/Second chat/)).toBeTruthy();
});

it("goes back to the board, and opens another version from its row", () => {
  const onClose = vi.fn();
  const onOpen = vi.fn();
  pane({ contentId: "AT-1", version: 2 }, { onClose, onOpen });

  fireEvent.click(screen.getByText("Lesson"));
  fireEvent.click(screen.getAllByText("Open")[0]);

  expect(onClose).toHaveBeenCalled();
  expect(onOpen).toHaveBeenCalledWith("AT-1", 1);
});
