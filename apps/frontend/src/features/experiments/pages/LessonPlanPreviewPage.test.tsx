// @vitest-environment jsdom
import { cleanup, render } from "@testing-library/react";
import type { ReactNode } from "react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";

import { LessonPlanPreviewPage } from "./LessonPlanPreviewPage";
import { snapshotMarkup } from "./snapshotMarkup";

const state = vi.hoisted(() => ({
  experiment: { data: undefined as unknown, isLoading: false },
  plan: { data: undefined as unknown, isLoading: false, isError: false },
  pdfPending: false,
}));

vi.mock("@/shared/router", () => ({
  Link: ({ href, children, className }: { href: string; children: ReactNode; className?: string }) => (
    <a href={href} className={className}>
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
afterEach(cleanup);

const draw = () => snapshotMarkup(render(<LessonPlanPreviewPage experimentId="EXP-1" />).container);

it("draws the loading, missing, unplanned and error states", () => {
  state.plan = { data: undefined, isLoading: true, isError: false };
  expect(draw()).toMatchSnapshot("loading");
  cleanup();
  state.plan = { data: undefined, isLoading: false, isError: false };
  state.experiment = { data: undefined, isLoading: false };
  expect(draw()).toMatchSnapshot("not found");
  cleanup();
  state.experiment = { data: { plan_version_id: null }, isLoading: false };
  expect(draw()).toMatchSnapshot("no plan");
  cleanup();
  state.experiment = { data: { plan_version_id: "PV-1" }, isLoading: false };
  state.plan = { data: undefined, isLoading: false, isError: true };
  expect(draw()).toMatchSnapshot("error");
});

it("draws the plan, idle and exporting", () => {
  expect(draw()).toMatchSnapshot("idle");
  cleanup();
  state.pdfPending = true;
  expect(draw()).toMatchSnapshot("exporting");
});
