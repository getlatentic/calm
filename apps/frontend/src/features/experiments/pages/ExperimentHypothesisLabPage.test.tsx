import type { ReactNode } from "react";

// @vitest-environment jsdom
import { render, screen } from "@testing-library/react";
import { beforeEach, expect, it, vi } from "vitest";

import type { ExperimentReadiness } from "../lib/experiments";

import { ExperimentHypothesisLabPage } from "./ExperimentHypothesisLabPage";

const state = vi.hoisted(() => ({
  experiment: { data: undefined as unknown, isLoading: false, isError: false },
}));

vi.mock("@/shared/router", () => ({
  Link: ({ href, children }: { children: ReactNode; href: string }) => <a href={href}>{children}</a>,
}));
vi.mock("../hooks/useExperiments", () => ({
  useExperiment: () => state.experiment,
  useExportExperimentPackets: () => ({ isPending: false, data: undefined, isError: false, mutate: vi.fn() }),
  useFollowExecution: () => undefined,
  useLaunchExperimentExecution: () => ({ isPending: false, mutateAsync: vi.fn() }),
  useRetryExperimentCondition: () => ({ isPending: false, variables: undefined, mutate: vi.fn() }),
  useUpdateExperimentFocalLearners: () => ({ isPending: false, mutateAsync: vi.fn() }),
}));
vi.mock("../hooks/useDownloadLessonPlanPdf", () => ({
  useDownloadPackPdf: () => ({ isPending: false, variables: undefined, mutate: vi.fn() }),
}));
vi.mock("../hooks/useSyntheticProgress", () => ({ useSyntheticProgress: () => ({ generation: null }) }));
vi.mock("../components/ExperimentPlanGate", () => ({ ExperimentPlanGate: () => <div>PlanGate</div> }));
vi.mock("../components/ExperimentConditionGrid", () => ({
  ExperimentConditionGrid: ({ runs }: { runs: unknown[] }) => <div>ConditionGrid {runs.length}</div>,
}));
vi.mock("../components/StudyDraws", () => ({
  StudyDraws: ({ draws }: { draws: unknown[] }) => <div>StudyDraws {draws.length}</div>,
}));
vi.mock("../components/ExperimentExecutionHistory", () => ({
  ExperimentExecutionHistory: ({ executions }: { executions: unknown[] }) => <div>History {executions.length}</div>,
}));
vi.mock("../components/ExperimentFocalLearnerPicker", () => ({
  ExperimentFocalLearnerPicker: () => <div>FocalPicker</div>,
}));
vi.mock("../components/H2LearnerTable", () => ({ H2LearnerTable: () => <div>H2Table</div> }));
vi.mock("../components/ExperimentPacketTable", () => ({
  ExperimentPacketTable: ({ packets }: { packets: unknown[] }) => <div>PacketTable {packets.length}</div>,
}));

beforeEach(() => {
  state.experiment = { data: undefined, isLoading: false, isError: false };
});

const READY: ExperimentReadiness = {
  lesson_approved: true,
  baseline_selected: true,
  h1_ready: true,
  base_pack_ready: false,
  learner_evidence_ready: true,
  h2_ready: true,
  h2_base_approved: true,
};
const run = (code: string, status: string) => ({
  condition_run_id: `${code}-${status}`,
  execution_id: "E",
  condition_code: code,
  hypothesis: "H1",
  status,
});
const execution = (attempt: number, status: string, extra: object = {}, hypothesis = "H1") => ({
  execution_id: `EXECUTION-${attempt}-ABCDEFGHIJKLMNOP`,
  experiment_id: "EXP",
  hypothesis,
  attempt_number: attempt,
  status,
  condition_runs: [],
  ...extra,
});
const load = (over: object = {}) => {
  state.experiment = {
    data: {
      experiment_id: "EXP",
      plan_version_id: "PV",
      baseline_approved_by: "T",
      lifecycle_status: "active",
      readiness: READY,
      executions: [],
      selected_focal_learners: [],
      ...over,
    },
    isLoading: false,
    isError: false,
  };
};
const open = (hypothesis: "H1" | "H2") =>
  render(<ExperimentHypothesisLabPage experimentId="EXP" hypothesis={hypothesis} />);

it("says the lab is loading, and that the experiment is missing when it failed to load", () => {
  state.experiment = { data: undefined, isLoading: true, isError: false };
  const view = open("H1");
  expect(screen.getByRole("status", { name: /Loading the H1 lab/ })).toBeTruthy();
  view.unmount();
  state.experiment = { data: undefined, isLoading: false, isError: true };
  open("H2");
  expect(screen.getByRole("heading", { name: "Experiment not found" })).toBeTruthy();
  expect(screen.getByRole("link", { name: "Back to research" }).getAttribute("href")).toBe("/research");
});

it("holds H1 at the plan gate until the teacher freezes the plan", () => {
  load({ baseline_approved_by: null });
  open("H1");
  expect(screen.getByText("PlanGate")).toBeTruthy();
  expect(screen.queryByText("H1 generation")).toBeNull();
});

it("shows H1's generation panel and the conditions of its latest attempt", () => {
  load({ executions: [execution(1, "succeeded", { condition_runs: [run("C0", "succeeded")] })] });
  open("H1");
  expect(screen.getByText("C0–C3 generated")).toBeTruthy();
  expect(screen.getByText("ConditionGrid 1")).toBeTruthy();
});

it("collapses earlier attempts under the latest", () => {
  load({ executions: [execution(1, "failed"), execution(2, "succeeded"), execution(3, "failed")] });
  open("H1");
  expect(screen.getByText("Previous attempts (2)")).toBeTruthy();
});

it("shows an imported study as draws, without a previous-attempts disclosure", () => {
  const study = { runtime_snapshot: { study_run: "S1" } };
  load({ executions: [execution(1, "succeeded", study), execution(2, "succeeded", study)] });
  open("H1");
  expect(screen.getByText("StudyDraws 2")).toBeTruthy();
  expect(screen.queryByText(/Previous attempts/)).toBeNull();
});

it("gives H2 the focal-learner picker and the learner table once it has run", () => {
  load({ executions: [execution(1, "succeeded", { packets: [{}, {}] }, "H2")] });
  open("H2");
  expect(screen.getByText("FocalPicker")).toBeTruthy();
  expect(screen.getByText("H2Table")).toBeTruthy();
  expect(screen.getByText("PacketTable 2")).toBeTruthy();
});

it("reads an ended experiment without the intro, the generation panel or the picker", () => {
  load({ lifecycle_status: "ended" });
  open("H2");
  expect(screen.getByText("H2 was not run before this experiment ended.")).toBeTruthy();
  expect(screen.queryByText("FocalPicker")).toBeNull();
  expect(screen.queryByText(/Personalisation:/)).toBeNull();
});

it("tells H2 apart in an ended study that had no Part 2", () => {
  load({
    lifecycle_status: "ended",
    executions: [execution(1, "succeeded", { runtime_snapshot: { study_run: "S1" } })],
  });
  open("H2");
  expect(screen.getByText("Not in the study's Part 2.")).toBeTruthy();
});
