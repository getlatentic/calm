// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import type { ComponentProps } from "react";
import { MemoryRouter } from "react-router";
import { afterEach, expect, it, vi } from "vitest";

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

afterEach(cleanup);

const deck: Material = {
  contentId: "AT-1",
  type: "slide-deck",
  label: "Slides",
  approvedVersion: 1,
  newestVersion: 2,
  status: "pending",
};

type PaneInputs = ComponentProps<typeof MaterialsPane>["shown"] &
  ComponentProps<typeof MaterialsPane>["navigate"] &
  ComponentProps<typeof MaterialsPane>["making"];

const pane = (open: { contentId: string; version: number } | null, over: Partial<PaneInputs> = {}) => {
  const inputs: PaneInputs = {
    materials: [deck],
    isLoading: false,
    open,
    chatNameOf: (id) => (id === "RVT-b" ? "Second chat" : null),
    onOpen: vi.fn(),
    onClose: vi.fn(),
    onChange: vi.fn(),
    toMake: [],
    onMake: vi.fn(),
    planState: "approved",
    ...over,
  };
  return render(
    <MemoryRouter>
      <MaterialsPane
        shown={{ materials: inputs.materials, isLoading: inputs.isLoading, open: inputs.open }}
        navigate={{
          chatNameOf: inputs.chatNameOf,
          onOpen: inputs.onOpen,
          onClose: inputs.onClose,
          onChange: inputs.onChange,
        }}
        making={{ toMake: inputs.toMake, onMake: inputs.onMake, planState: inputs.planState }}
      />
    </MemoryRouter>,
  );
};

it("opens a material at its newest version from the list", () => {
  const onOpen = vi.fn();
  pane(null, { onOpen });

  fireEvent.click(screen.getByTestId("open-AT-1"));

  expect(onOpen).toHaveBeenCalledWith("AT-1", 2);
});

it("shows the open version's page, approves exactly that version, and names the chat that made each", () => {
  pane({ contentId: "AT-1", version: 2 });

  expect(screen.getByTestId("frame").textContent).toBe("slide-deck v2");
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


it("offers what the lesson has not made, and asks for it", () => {
  const onMake = vi.fn();
  pane(null, { toMake: [{ type: "class-test", label: "Class test" }], onMake });

  expect(screen.getByText("Not made")).toBeTruthy();
  fireEvent.click(screen.getByTestId("make-class-test"));

  expect(onMake).toHaveBeenCalledWith({ type: "class-test", label: "Class test" });
});

it("says so when nothing can be made until the plan is approved", () => {
  pane(null, { materials: [], toMake: [] });

  expect(screen.getByText(/open once its plan is approved/)).toBeTruthy();
  expect(screen.queryByText("Not made")).toBeNull();
});


it("asks for the plan's approval before other materials can be made, and offers the plan's other ways", () => {
  pane(null, { planState: "draft" });
  expect(screen.getByText(/approve it, and the other materials can be made/)).toBeTruthy();
  cleanup();

  pane(null, {
    materials: [],
    planState: "none",
    toMake: [{ type: "lesson-plan", label: "Lesson plan", ways: "/app/lessons/L-1/plan/new" }],
  });
  expect(screen.getByText("Import, write or reuse").getAttribute("href")).toBe("/app/lessons/L-1/plan/new");
});
