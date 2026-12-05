import type { ReactNode } from "react";

// @vitest-environment jsdom
import { render } from "@testing-library/react";
import { beforeEach, expect, it, vi } from "vitest";

import { LessonPlanPreviewPage } from "./LessonPlanPreviewPage";
import { snapshotMarkup } from "./snapshotMarkup";

const state = vi.hoisted(() => ({
  experiment: { data: undefined as unknown, isLoading: false },
  plan: { data: undefined as unknown, isLoading: false, isError: false },
  pdfPending: false,
}));

vi.mock("@/shared/router", () => ({
  Link: ({ href, children, className }: { children: ReactNode; className?: string; href: string; }) => (
    <a className={className} href={href}>
      {children}
    </a>
  ),
}));
vi.mock("../hooks/useExperiments", () => ({ useExperiment: () => state.experiment }));
vi.mock("@/features/lesson-plan/hooks/usePlanVersion", () => ({ usePlanVersion: () => state.plan }));
vi.mock("../hooks/useDownloadLessonPlanPdf", () => ({
  useDownloadLessonPlanPdf: () => ({ isPending: state.pdfPending, mutate: () => undefined }),
}));
vi.mock("@/features/lesson-plan/components/SessionPlanView", () => ({
  SessionPlanView: () => <div data-stub="plan" />,
}));
vi.mock("@/features/content/components/LessonNoteSection", () => ({
  LessonNoteSection: () => <div data-stub="note" />,
}));

beforeEach(() => {
  state.experiment = { data: { plan_version_id: "PV-1" }, isLoading: false };
  state.plan = { data: { version_id: "PV-1", session_plan: { steps: [] } }, isLoading: false, isError: false };
  state.pdfPending = false;
});

const draw = () => {
  const view = render(<LessonPlanPreviewPage experimentId="EXP-1" />);
  const snapshot = snapshotMarkup(view.container);
  view.unmount();
  return snapshot;
};

it("draws the loading, missing, unplanned and error states", () => {
  state.plan = { data: undefined, isLoading: true, isError: false };
  expect(draw()).toMatchSnapshot("loading");
  state.plan = { data: undefined, isLoading: false, isError: false };
  state.experiment = { data: undefined, isLoading: false };
  expect(draw()).toMatchSnapshot("not found");
  state.experiment = { data: { plan_version_id: null }, isLoading: false };
  expect(draw()).toMatchSnapshot("no plan");
  state.experiment = { data: { plan_version_id: "PV-1" }, isLoading: false };
  state.plan = { data: undefined, isLoading: false, isError: true };
  expect(draw()).toMatchSnapshot("error");
});

it("draws the plan, idle and exporting", () => {
  expect(draw()).toMatchSnapshot("idle");
  state.pdfPending = true;
  expect(draw()).toMatchSnapshot("exporting");
});
