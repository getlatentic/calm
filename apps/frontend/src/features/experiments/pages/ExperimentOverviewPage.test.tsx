import type { ReactNode } from "react";

// @vitest-environment jsdom
import { render } from "@testing-library/react";
import { beforeEach, expect, it, vi } from "vitest";

import { ExperimentOverviewPage } from "./ExperimentOverviewPage";
import { snapshotMarkup } from "./snapshotMarkup";

const state = vi.hoisted(() => ({
  experiment: { data: undefined as unknown, isLoading: false, isError: false },
  stats: { data: undefined as unknown },
  workflow: { data: undefined as unknown },
}));

vi.mock("@/shared/router", () => ({
  Link: ({ href, children, className }: { children: ReactNode; className?: string; href: string }) => (
    <a className={className} href={href}>
      {children}
    </a>
  ),
}));
vi.mock("@/shared/utils/relativeTime", () => ({
  formatRelativeTime: (value?: string) => (value ? "2 days ago" : ""),
  parseApiMoment: (value: string) => Date.parse(value),
}));
vi.mock("../hooks/useExperiments", () => ({
  useExperiment: () => state.experiment,
  useSetExperimentSandbox: () => ({ isPending: false, mutate: () => undefined }),
}));
vi.mock("../hooks/useExperimentResults", () => ({ useExperimentStatistics: () => state.stats }));
vi.mock("../hooks/useExperimentWorkflow", () => ({ useExperimentWorkflow: () => state.workflow }));
vi.mock("../components/ConcludedRecordCard", () => ({ ConcludedRecordCard: () => <div data-stub="concluded" /> }));
vi.mock("../components/ProvenanceSection", () => ({ ProvenanceSection: () => <div data-stub="provenance" /> }));
vi.mock("../components/WorkflowChecklist", () => ({ WorkflowChecklist: () => <div data-stub="workflow" /> }));

const experiment = {
  experiment_id: "EXP-1",
  lifecycle_status: "running",
  learner_count: 1,
  baseline_version_label: "LPV-0123456789abcdef0123 · approved 2026-10-01",
  baseline_approved_by: "Ada",
  is_sandbox: false,
  executions: [{ updated_at: "2026-11-01T10:00:00Z", created_at: "2026-10-30T10:00:00Z" }],
  readiness: {
    lesson_approved: false,
    lesson_note_approved: false,
    baseline_selected: false,
    h2_base_approved: false,
    learner_evidence_ready: false,
    base_pack_approved: false,
  },
  h1_summary: { ready: false, execution_count: 0, latest_execution_status: null },
  h2_summary: { ready: false },
};
const succeeded = {
  ...experiment,
  readiness: { ...experiment.readiness, base_pack_approved: true },
  h1_summary: { ready: true, execution_count: 1, latest_execution_status: "succeeded" },
  h2_summary: { ready: true },
};

beforeEach(() => {
  state.experiment = { data: experiment, isLoading: false, isError: false };
  state.stats = { data: undefined };
  state.workflow = { data: undefined };
});

const draw = () => {
  const view = render(<ExperimentOverviewPage experimentId="EXP-1" />);
  const snapshot = snapshotMarkup(view.container);
  view.unmount();
  return snapshot;
};

it("draws loading and missing", () => {
  state.experiment = { data: undefined, isLoading: true, isError: false };
  expect(draw()).toMatchSnapshot("loading");
  state.experiment = { data: undefined, isLoading: false, isError: true };
  expect(draw()).toMatchSnapshot("missing");
});

it("draws a running experiment that is not ready, with a next action and attention", () => {
  state.workflow = {
    data: {
      phases: [],
      summary: undefined,
      next_action: { label: "Approve the plan", href: "/h1" },
      attention: [1, 2],
    },
  };
  expect(draw()).toMatchSnapshot("next and attention");
  state.workflow = { data: { phases: [], next_action: { label: "Approve the plan" }, attention: [] } };
  expect(draw()).toMatchSnapshot("next only");
  state.workflow = { data: { phases: [], next_action: null, attention: [1] } };
  expect(draw()).toMatchSnapshot("attention only");
  state.workflow = { data: { phases: [], next_action: null, attention: [] } };
  expect(draw()).toMatchSnapshot("all done");
});

it("draws a ready experiment with audit statistics", () => {
  state.experiment = {
    data: { ...succeeded, learner_count: 3, baseline_version_label: null, executions: [] },
    isLoading: false,
    isError: false,
  };
  state.stats = { data: { source_audit: { n_items: 4, n_ratings: 0 } } };
  expect(draw()).toMatchSnapshot("audit queued");
  state.stats = { data: { source_audit: { n_items: 4, n_ratings: 7 } } };
  expect(draw()).toMatchSnapshot("audit rated");
  state.experiment = {
    data: { ...succeeded, is_sandbox: true, baseline_version_label: "plain" },
    isLoading: false,
    isError: false,
  };
  state.stats = { data: undefined };
  expect(draw()).toMatchSnapshot("sandbox");
});

it("draws an ended experiment", () => {
  state.experiment = { data: { ...experiment, lifecycle_status: "ended" }, isLoading: false, isError: false };
  expect(draw()).toMatchSnapshot();
});
