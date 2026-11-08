// @vitest-environment jsdom
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";

import type { PlanGenerationResponse } from "../hooks/usePlanGenerator";
import { GeneratorOutput } from "./GeneratorOutput";

const materials = vi.hoisted(() => vi.fn());

vi.mock("@/features/content-chat/ContentChat", () => ({
  ContentChat: () => null,
}));
vi.mock("@/features/content/components/LessonContentCard", () => ({
  LessonContentCard: (props: { without?: string[] }) => {
    materials(props);
    return <section data-testid="materials" />;
  },
}));
vi.mock("./SessionPlanView", () => ({
  SessionPlanView: () => <section data-testid="plan" />,
}));

afterEach(() => {
  cleanup();
  materials.mockClear();
});

const plan = (status: string) =>
  ({
    plan_id: "LP-1",
    version_id: "LPV-1",
    version_status: status,
    session_plan: {},
  }) as unknown as PlanGenerationResponse;

const output = (status: string) => (
  <GeneratorOutput
    planData={plan(status)}
    isApproving={false}
    onApprove={() => undefined}
    onRegenerate={() => undefined}
  />
);

it("shows the plan itself before the materials made from it", () => {
  render(output("approved"));

  const position = screen
    .getByTestId("plan")
    .compareDocumentPosition(screen.getByTestId("materials"));
  expect(position & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
});

it("leaves the plan's own row out of the materials, since the plan is above", () => {
  render(output("approved"));

  expect(materials).toHaveBeenCalledWith(
    expect.objectContaining({ without: ["lesson-plan"] }),
  );
});

it("shows only the plan while it is not approved", () => {
  render(output("draft"));

  expect(screen.getByTestId("plan")).toBeTruthy();
  expect(screen.queryByTestId("materials")).toBeNull();
});
