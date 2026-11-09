// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router";
import { afterEach, expect, it, vi } from "vitest";

import { MakeMaterials } from "./MakeMaterials";

const state = vi.hoisted(() => ({
  create: vi.fn(),
  pending: false,
  failure: null as string | null,
  content: [] as unknown[],
}));

vi.mock("@/features/content/hooks/useContent", () => ({
  useContentTypes: () => ({
    data: [
      {
        type: "slide-deck",
        label: "Slides",
        made_from_a_plan_version: true,
        retired: false,
      },
      {
        type: "lesson-note",
        label: "Lesson note",
        made_from_a_plan_version: true,
        retired: false,
      },
      {
        type: "lesson-plan",
        label: "Lesson plan",
        made_from_a_plan_version: false,
        retired: false,
      },
    ],
  }),
  useGenerateContent: () => ({
    create: state.create,
    isPending: state.pending,
    isError: false,
    failure: state.failure,
  }),
  useLessonContent: () => ({ data: state.content }),
}));
vi.mock("@/features/content/hooks/useGenerationProgress", () => ({
  useGenerationProgress: () => [],
}));
vi.mock("@/features/content-chat/LiveWork", () => ({
  LiveWork: ({ title }: { title: string }) => <p>{title}</p>,
}));

afterEach(() => {
  cleanup();
  state.pending = false;
  state.failure = null;
  state.content = [];
});

it("offers a button for each material the class can be given, in teaching order", () => {
  render(
    <MemoryRouter>
      <MakeMaterials planVersionId="LPV-1" />
    </MemoryRouter>,
  );

  expect(
    screen.getAllByRole("button").map((button) => button.textContent),
  ).toEqual(["Create lesson note", "Create slides"]);
});

it("asks for the material from that plan version", () => {
  render(
    <MemoryRouter>
      <MakeMaterials planVersionId="LPV-1" />
    </MemoryRouter>,
  );

  fireEvent.click(screen.getByRole("button", { name: "Create slides" }));

  expect(state.create).toHaveBeenCalledWith({});
});

it("shows the agent at work while a material is being made", () => {
  state.pending = true;
  render(
    <MemoryRouter>
      <MakeMaterials planVersionId="LPV-1" />
    </MemoryRouter>,
  );

  expect(
    screen.getAllByText("The agent is writing the lesson note").length,
  ).toBe(1);
});

it("offers a way into a material once it is made", () => {
  state.content = [
    {
      id: "C-1",
      type: "lesson-note",
      level: "class",
      review_status: "pending",
    },
  ];
  render(
    <MemoryRouter>
      <MakeMaterials planVersionId="LPV-1" />
    </MemoryRouter>,
  );

  expect(
    screen
      .getByRole("link", { name: "Review lesson note" })
      .getAttribute("href"),
  ).toBe("/research/teacher/content/C-1");
});
