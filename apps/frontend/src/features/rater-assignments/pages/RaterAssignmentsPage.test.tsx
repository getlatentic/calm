// @vitest-environment jsdom
import { cleanup, render } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";

import type { ExperimentAssignments } from "../types";
import { RaterAssignmentsPage } from "./RaterAssignmentsPage";

const hooks = vi.hoisted(() => ({
  useExperimentAssignments: vi.fn(),
  useRaters: vi.fn(),
  useAssignAudit: vi.fn(),
  useAssignBundle: vi.fn(),
  useAssignH1: vi.fn(),
  useAssignH2: vi.fn(),
  useExperiment: vi.fn(),
}));
vi.mock("../hooks/useRaterAssignments", () => hooks);
vi.mock("@/features/experiments/hooks/useExperiments", () => ({
  useExperiment: hooks.useExperiment,
}));

afterEach(cleanup);

const idle = { isPending: false, isSuccess: false, isError: false, mutate: vi.fn() };
const ada = { assignment_id: "a1", rater_id: "r1", display_name: "Ada", is_adjudicator: false };
const judge = { assignment_id: "a2", rater_id: "r2", display_name: "Judge", is_adjudicator: true };

const FULL: ExperimentAssignments = {
  experiment_id: "e1",
  h1: { lesson_period_id: "l1", lesson_title: "Fractions", raters: [ada], capacity: 3 },
  h2: [
    {
      focal_case_id: "f1",
      student_id: "S1",
      student_full_name: "Bola Ade",
      focal_case_type: "weak",
      raters: [ada],
      capacity: 3,
    },
    {
      focal_case_id: "f2",
      student_id: "S2",
      student_full_name: null,
      focal_case_type: "strong",
      raters: [],
      capacity: 1,
    },
  ],
  audit: [
    {
      audit_item_id: "au1",
      raters: [ada],
      adjudicators: [judge],
      capacity: 2,
      adjudicator_capacity: 1,
    },
  ],
};

function arrange(view: ExperimentAssignments | undefined, flags: { isLoading?: boolean; isError?: boolean } = {}) {
  hooks.useExperimentAssignments.mockReturnValue({ data: view, isLoading: false, isError: false, ...flags });
  hooks.useRaters.mockReturnValue({
    data: [
      { rater_id: "r1", display_name: "Ada" },
      { rater_id: "r2", display_name: "Judge" },
      { rater_id: "r3", display_name: "Chi" },
    ],
  });
  hooks.useExperiment.mockReturnValue({ data: { lifecycle_status: "running", experiment_id: "e1" } });
  (["useAssignAudit", "useAssignBundle", "useAssignH1", "useAssignH2"] as const).forEach((name) => {
    hooks[name].mockReturnValue(idle);
  });
  return render(<RaterAssignmentsPage experimentId="e1" />).container.innerHTML;
}

it("loading", () => {
  expect(arrange(undefined, { isLoading: true })).toMatchSnapshot();
});
it("error", () => {
  expect(arrange(undefined, { isError: true })).toMatchSnapshot();
});
it("filled", () => {
  expect(arrange(FULL)).toMatchSnapshot();
});
it("empty slots", () => {
  expect(arrange({ experiment_id: "e1", h1: null, h2: [], audit: [] })).toMatchSnapshot();
});
