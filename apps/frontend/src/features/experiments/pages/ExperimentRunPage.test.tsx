// @vitest-environment jsdom
import { render } from "@testing-library/react";
import { expect, it, vi } from "vitest";

import ExperimentRunPage from "./ExperimentRunPage";
import { snapshotMarkup } from "./snapshotMarkup";

const state = vi.hoisted(() => ({ experiment: { data: undefined as unknown } }));

vi.mock("../hooks/useExperiments", () => ({ useExperiment: () => state.experiment }));
vi.mock("../components/SyntheticTestPanel", () => ({
  SyntheticTestPanel: () => <div data-stub="panel" />,
}));


it("draws an ended experiment and a running one", () => {
  state.experiment = { data: { lifecycle_status: "ended" } };
  const view = render(<ExperimentRunPage experimentId="EXP-1" />);
  expect(snapshotMarkup(view.container)).toMatchSnapshot("ended");
  view.unmount();
  state.experiment = { data: { lifecycle_status: "running" } };
  const utils = render(<ExperimentRunPage experimentId="EXP-1" />);
  expect(snapshotMarkup(utils.container)).toMatchSnapshot("running");
});
