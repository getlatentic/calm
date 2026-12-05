// @vitest-environment jsdom
import { render } from "@testing-library/react";
import { beforeEach, expect, it, vi } from "vitest";

import ExperimentResultsPage from "./ExperimentResultsPage";
import { snapshotMarkup } from "./snapshotMarkup";

const state = vi.hoisted(() => ({
  experiment: { data: undefined as unknown },
  ratings: { data: undefined as unknown, isLoading: false },
  stats: { data: undefined as unknown, isLoading: false },
  tally: { data: undefined as unknown },
}));
const show = vi.hoisted(() => (name: string) => () => <div data-stub={name} />);

vi.mock("@/features/study-ratings/StudyLessonResults", () => ({ StudyLessonResults: show("study") }));
vi.mock("@/features/study-ratings/useStudyRatings", () => ({ useStudyRatingsTally: () => state.tally }));
vi.mock("../components/ExperimentStatistics", () => ({ ExperimentStatistics: show("statistics") }));
vi.mock("../components/charts/EvaluationCharts", () => ({ EvaluationCharts: show("charts") }));
vi.mock("../components/OfflineRatingImport", () => ({ OfflineRatingImport: show("import") }));
vi.mock("../components/ResearchRatingsProgress", () => ({ ResearchRatingsProgress: show("progress") }));
vi.mock("../components/ResearchResultsSummary", () => ({ ResearchResultsSummary: show("summary") }));
vi.mock("../components/SyntheticProxyCard", () => ({ SyntheticProxyCard: show("proxy") }));
vi.mock("../hooks/useExperiments", () => ({ useExperiment: () => state.experiment }));
vi.mock("../hooks/useExperimentResults", () => ({
  useExperimentRatings: () => state.ratings,
  useExperimentStatistics: () => state.stats,
}));

const ran = { lifecycle_status: "running", plan_version_id: "PV-1", executions: [{}] };

beforeEach(() => {
  state.experiment = { data: ran };
  state.ratings = { data: undefined, isLoading: false };
  state.stats = { data: undefined, isLoading: false };
  state.tally = { data: [] };
});

const draw = () => {
  const view = render(<ExperimentResultsPage experimentId="EXP-1" />);
  const snapshot = snapshotMarkup(view.container);
  view.unmount();
  return snapshot;
};

it("draws a lesson that has not run", () => {
  state.experiment = { data: { ...ran, executions: [] } };
  expect(draw()).toMatchSnapshot();
});

it("draws a concluded lesson rated in the study", () => {
  state.experiment = { data: { ...ran, lifecycle_status: "ended" } };
  state.tally = { data: [{ plan_version_id: "PV-1" }] };
  expect(draw()).toMatchSnapshot();
});

it("draws a run with no expert ratings, running and concluded", () => {
  expect(draw()).toMatchSnapshot("running");
  state.experiment = { data: { ...ran, lifecycle_status: "ended" } };
  expect(draw()).toMatchSnapshot("concluded");
});

it("draws a run with expert ratings, charts and a synthetic proxy", () => {
  state.ratings = { data: { total_ratings: 3, synthetic: { n: 1 } }, isLoading: false };
  state.stats = {
    data: { h1: { n_ratings: 2 }, h2: { n_ratings: 0 }, source_audit: { n_ratings: 0 } },
    isLoading: false,
  };
  expect(draw()).toMatchSnapshot();
});
