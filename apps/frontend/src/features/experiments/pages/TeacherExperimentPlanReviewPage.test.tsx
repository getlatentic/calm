import type { ReactNode } from "react";

// @vitest-environment jsdom
import { fireEvent, render, screen } from "@testing-library/react";
import { beforeEach, expect, it, vi } from "vitest";

import { snapshotMarkup } from "./snapshotMarkup";
import { TeacherExperimentPlanReviewPage } from "./TeacherExperimentPlanReviewPage";

const state = vi.hoisted(() => ({
  experiment: { data: undefined as unknown, isLoading: false },
  resolve: { data: undefined as unknown, isLoading: false },
  plan: { planData: undefined as unknown, isFetching: false },
  freeze: { isPending: false, isError: false, error: null as unknown },
  edit: { isPending: false, isError: false, error: null as unknown },
}));

vi.mock("@/shared/router", () => ({
  Link: ({ href, children, className }: { children: ReactNode; className?: string; href: string; }) => (
    <a className={className} href={href}>
      {children}
    </a>
  ),
  useRouter: () => ({ push: () => undefined }),
}));
vi.mock("@tanstack/react-query", () => ({ useQuery: () => state.resolve }));
vi.mock("@/shared/api/client", () => ({ apiFetch: () => undefined }));
vi.mock("../hooks/useExperiments", () => ({
  useExperimentSummary: () => state.experiment,
  useFreezeExperimentPlan: () => ({ ...state.freeze, mutateAsync: () => undefined }),
}));
vi.mock("@/features/lesson-plan/hooks/usePlanGenerator", () => ({
  usePlanGenerator: () => state.plan,
}));
vi.mock("@/features/lesson-plan/hooks/useManualEdit", () => ({
  useManualEdit: () => ({ ...state.edit, mutateAsync: () => undefined }),
}));
vi.mock("@/features/lesson-plan/hooks/useTextSelection", () => ({
  useTextSelection: () => ({ selection: null, clear: () => undefined }),
}));
vi.mock("@/features/content-chat/ContentChat", () => ({ ContentChat: () => <div data-stub="chat" /> }));
vi.mock("@/features/lesson-plan/components/SessionPlanView", () => ({
  SessionPlanView: () => <div data-stub="plan" />,
}));
vi.mock("@/features/lesson-plan/components/LessonPlanManualEditor", () => ({
  LessonPlanManualEditor: () => <div data-stub="editor" />,
}));

const experiment = {
  experiment_id: "EXP-1",
  experiment_code: "E1",
  lesson_title: "Fractions",
  subject_name: "Maths",
  grade_level: "JSS1",
  term: "T1",
  plan_version_id: "PV-1",
  baseline_approved_by: null as null | string,
};
const planData = { version_id: "PV-2", session_plan: { steps: [] }, unmet_requirements: ["Add a worked example"] };

beforeEach(() => {
  state.experiment = { data: experiment, isLoading: false };
  state.resolve = { data: { plan_id: "PLAN-1" }, isLoading: false };
  state.plan = { planData, isFetching: false };
  state.freeze = { isPending: false, isError: false, error: null };
  state.edit = { isPending: false, isError: false, error: null };
});

const draw = () => {
  const view = render(<TeacherExperimentPlanReviewPage experimentId="EXP-1" />);
  const snapshot = snapshotMarkup(view.container);
  view.unmount();
  return snapshot;
};

it("draws loading, missing and unplanned lessons", () => {
  state.experiment = { data: undefined, isLoading: true };
  expect(draw()).toMatchSnapshot("loading");
  state.experiment = { data: undefined, isLoading: false };
  expect(draw()).toMatchSnapshot("not found");
  state.experiment = { data: { ...experiment, plan_version_id: null }, isLoading: false };
  expect(draw()).toMatchSnapshot("no draft");
});

it("draws the draft while it loads", () => {
  state.resolve = { data: undefined, isLoading: true };
  expect(draw()).toMatchSnapshot("resolving");
  state.plan = { planData: undefined, isFetching: true };
  state.resolve = { data: { plan_id: "PLAN-1" }, isLoading: false };
  expect(draw()).toMatchSnapshot("fetching");
});

it("draws the plan to review, with a failed accept", () => {
  expect(draw()).toMatchSnapshot("review");
  state.freeze = { isPending: false, isError: true, error: new Error("Locked") };
  expect(draw()).toMatchSnapshot("accept failed");
});

it("draws an accepted plan", () => {
  state.experiment = { data: { ...experiment, baseline_approved_by: "T1" }, isLoading: false };
  expect(draw()).toMatchSnapshot();
});

it("draws the editor", () => {
  const view = render(<TeacherExperimentPlanReviewPage experimentId="EXP-1" />);
  fireEvent.click(screen.getByText("Edit the plan"));
  expect(snapshotMarkup(view.container)).toMatchSnapshot();
});
