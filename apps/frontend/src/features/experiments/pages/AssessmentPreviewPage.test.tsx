import type { ReactNode } from "react";

// @vitest-environment jsdom
import { render } from "@testing-library/react";
import { beforeEach, expect, it, vi } from "vitest";

import { AssessmentPreviewPage } from "./AssessmentPreviewPage";
import { snapshotMarkup } from "./snapshotMarkup";

const state = vi.hoisted(() => ({
  experiment: { data: undefined as unknown, isLoading: false },
  diagnostic: { data: undefined as unknown, isLoading: false, isError: false },
}));

vi.mock("@/shared/router", () => ({
  Link: ({ href, children, className }: { children: ReactNode; className?: string; href: string }) => (
    <a className={className} href={href}>
      {children}
    </a>
  ),
}));
vi.mock("@tanstack/react-query", () => ({ useQuery: () => state.diagnostic }));
vi.mock("../hooks/useExperiments", () => ({ useExperiment: () => state.experiment }));
vi.mock("../lib/api", () => ({ getDiagnosticQuestions: () => undefined }));
vi.mock("@calm/react", () => ({ ClassTestText: ({ text }: { text: string }) => <span>{text}</span> }));

const diagnostic = {
  subject: "Maths",
  topic: "Number",
  subtopic: null,
  objectives: [
    {
      lesson_objective_id: "O1",
      objective_text: "Add fractions",
      items: [
        { item_id: "I1", stem: "1/2 + 1/2", options: { A: "1", B: "2" }, difficulty: "easy" },
        { item_id: "I2", stem: "1/3 + 1/3", options: { A: "2/3" }, difficulty: null },
      ],
    },
    { lesson_objective_id: "O2", objective_text: null, items: [] },
  ],
};

beforeEach(() => {
  state.experiment = { data: { plan_version_id: "PV-1" }, isLoading: false };
  state.diagnostic = { data: diagnostic, isLoading: false, isError: false };
});

const draw = () => {
  const view = render(<AssessmentPreviewPage experimentId="EXP-1" />);
  const snapshot = snapshotMarkup(view.container);
  view.unmount();
  return snapshot;
};

it("draws the loading, missing and error states", () => {
  state.diagnostic = { data: undefined, isLoading: true, isError: false };
  expect(draw()).toMatchSnapshot("loading");
  state.diagnostic = { data: undefined, isLoading: false, isError: false };
  state.experiment = { data: undefined, isLoading: false };
  expect(draw()).toMatchSnapshot("no experiment");
  state.experiment = { data: { plan_version_id: "PV-1" }, isLoading: false };
  state.diagnostic = { data: undefined, isLoading: false, isError: true };
  expect(draw()).toMatchSnapshot("error");
});

it("draws the items by objective", () => {
  expect(draw()).toMatchSnapshot();
});

it("draws an assessment with no items", () => {
  state.diagnostic = {
    data: { ...diagnostic, subject: null, topic: null, objectives: [] },
    isLoading: false,
    isError: false,
  };
  expect(draw()).toMatchSnapshot();
});
