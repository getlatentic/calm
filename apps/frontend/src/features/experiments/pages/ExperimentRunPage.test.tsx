// @vitest-environment jsdom
import { cleanup, render } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";

import ExperimentRunPage from "./ExperimentRunPage";
import { snapshotMarkup } from "./snapshotMarkup";

const state = vi.hoisted(() => ({ experiment: { data: undefined as unknown } }));

vi.mock("../hooks/useExperiments", () => ({ useExperiment: () => state.experiment }));
vi.mock("../components/SyntheticTestPanel", () => ({
  SyntheticTestPanel: () => <div data-stub="panel" />,
}));

afterEach(cleanup);

it("draws an ended experiment and a running one", () => {
  state.experiment = { data: { lifecycle_status: "ended" } };
  const ended = render(<ExperimentRunPage experimentId="EXP-1" />);
  expect(snapshotMarkup(ended.container)).toMatchSnapshot("ended");
  ended.unmount();
  state.experiment = { data: { lifecycle_status: "running" } };
  const running = render(<ExperimentRunPage experimentId="EXP-1" />);
  expect(snapshotMarkup(running.container)).toMatchSnapshot("running");
});
