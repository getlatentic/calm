// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";

import { MakeMaterials } from "./MakeMaterials";

const state = vi.hoisted(() => ({ create: vi.fn() }));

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
  useGenerateContent: () => ({ create: state.create, isPending: false }),
}));

afterEach(cleanup);

it("offers a button for each material the class can be given, in teaching order", () => {
  render(<MakeMaterials planVersionId="LPV-1" />);

  expect(
    screen.getAllByRole("button").map((button) => button.textContent),
  ).toEqual(["Create lesson note", "Create slides"]);
});

it("asks for the material from that plan version", () => {
  render(<MakeMaterials planVersionId="LPV-1" />);

  fireEvent.click(screen.getByRole("button", { name: "Create slides" }));

  expect(state.create).toHaveBeenCalledWith({});
});
