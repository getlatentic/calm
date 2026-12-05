// @vitest-environment jsdom
import { cleanup, render } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";

import ExperimentLivePage from "./ExperimentLivePage";
import { snapshotMarkup } from "./snapshotMarkup";

const state = vi.hoisted(() => ({
  log: { entries: [] as unknown[], connected: false },
  experiment: { data: undefined as unknown },
}));

vi.mock("../hooks/useSyntheticLog", () => ({ useSyntheticLog: () => state.log }));
vi.mock("../hooks/useExperiments", () => ({ useExperiment: () => state.experiment }));

beforeEach(() => {
  state.log = { entries: [], connected: false };
  state.experiment = { data: { lifecycle_status: "running" } };
});
afterEach(cleanup);

const draw = () => snapshotMarkup(render(<ExperimentLivePage experimentId="EXP-1" />).container);

it("draws an ended experiment", () => {
  state.experiment = { data: { lifecycle_status: "ended" } };
  expect(draw()).toMatchSnapshot();
});

it("draws a stream that is connecting with no activity", () => {
  expect(draw()).toMatchSnapshot();
});

it("draws a connected stream with entries", () => {
  state.log = {
    connected: true,
    entries: [
      { flow: "generation", type: "progress", total: 4, done: 1, message: "Making packs" },
      { flow: "ratings", type: "error", message: "Failed" },
      { flow: "custom", type: "info" },
    ],
  };
  expect(draw()).toMatchSnapshot();
});
