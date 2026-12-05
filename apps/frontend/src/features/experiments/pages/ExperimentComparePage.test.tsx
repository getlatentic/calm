// @vitest-environment jsdom
import { render } from "@testing-library/react";
import { beforeEach, expect, it, vi } from "vitest";

import ExperimentComparePage from "./ExperimentComparePage";
import { snapshotMarkup } from "./snapshotMarkup";

const state = vi.hoisted(() => ({
  query: { data: undefined as unknown, isLoading: false, isError: false },
}));

vi.mock("@calm/react", () => ({
  SectionCompare: ({ leftLabel, rightLabel }: { leftLabel: string; rightLabel: string }) => (
    <div data-stub="compare">{`${leftLabel} | ${rightLabel}`}</div>
  ),
}));
vi.mock("@/shared/components/ui/Picker", () => ({
  Picker: ({ options }: { options: { label: string }[] }) => (
    <div data-stub="picker">{options.map((option) => option.label).join("|")}</div>
  ),
}));
vi.mock("../hooks/useExperimentComparison", () => ({ useExperimentComparison: () => state.query }));

beforeEach(() => {
  state.query = { data: undefined, isLoading: false, isError: false };
});

const draw = () => {
  const view = render(<ExperimentComparePage experimentId="EXP-1" />);
  const snapshot = snapshotMarkup(view.container);
  view.unmount();
  return snapshot;
};

it("draws loading and error", () => {
  state.query = { data: undefined, isLoading: true, isError: false };
  expect(draw()).toMatchSnapshot("loading");
  state.query = { data: undefined, isLoading: false, isError: true };
  expect(draw()).toMatchSnapshot("error");
});

it("draws a lesson with nothing to compare", () => {
  state.query = { data: { h1: [], h2_bands: [] }, isLoading: false, isError: false };
  expect(draw()).toMatchSnapshot();
});

it("draws the conditions and learners to compare", () => {
  state.query = {
    data: {
      h1: ["C0", "C1", "C3"].map((code) => ({ condition_code: code, manifest: { topic: code } })),
      h2_bands: [
        { learner_id: "L2", band: "extend", base: {}, personalised: {} },
        { learner_id: "L1", band: "odd", base: {}, personalised: {} },
      ],
    },
    isLoading: false,
    isError: false,
  };
  expect(draw()).toMatchSnapshot();
});
