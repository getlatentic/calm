// @vitest-environment jsdom
import { cleanup, render } from "@testing-library/react";
import type { ReactNode } from "react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";

import { LearnerPackComparePage } from "./LearnerPackComparePage";
import { snapshotMarkup } from "./snapshotMarkup";

const state = vi.hoisted(() => ({ experiment: { data: undefined as unknown, isLoading: false } }));

vi.mock("@/shared/router", () => ({
  Link: ({ href, children, className }: { href: string; children: ReactNode; className?: string }) => (
    <a href={href} className={className}>
      {children}
    </a>
  ),
}));
vi.mock("../hooks/useExperiments", () => ({ useExperiment: () => state.experiment }));
vi.mock("@/features/study-review/Part2Review", () => ({ Part2Review: () => <div data-stub="review" /> }));

const focal = { learner_id: "L1", learner_name: "Ada", focal_type: "weak", learner_state_snapshot: {} };
const runs = (ids: (string | null)[]) => [
  { condition_code: "P0", learner_id: "L1", artefact_id: ids[0] },
  { condition_code: "P1", learner_id: "L1", artefact_id: ids[1] },
];
const experiment = (condition_runs: unknown[]) => ({
  plan_version_id: "PV-1",
  executions: [{ hypothesis: "H2", attempt_number: 1, focal_cases: [focal], condition_runs }],
});

beforeEach(() => {
  state.experiment = { data: experiment(runs(["A", "B"])), isLoading: false };
});
afterEach(cleanup);

const draw = () =>
  snapshotMarkup(render(<LearnerPackComparePage experimentId="EXP-1" learnerId="L1" />).container);

it("draws loading and a learner who is not focal", () => {
  state.experiment = { data: undefined, isLoading: true };
  expect(draw()).toMatchSnapshot("loading");
  cleanup();
  state.experiment = { data: { plan_version_id: "PV-1", executions: [] }, isLoading: false };
  expect(draw()).toMatchSnapshot("not focal");
});

it("draws both notes made, and one missing", () => {
  expect(draw()).toMatchSnapshot("both");
  cleanup();
  state.experiment = { data: experiment(runs(["A", null])), isLoading: false };
  expect(draw()).toMatchSnapshot("one missing");
});
