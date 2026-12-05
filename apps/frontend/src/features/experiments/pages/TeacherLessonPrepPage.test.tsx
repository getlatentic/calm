// @vitest-environment jsdom
import { cleanup, render } from "@testing-library/react";
import type { ReactNode } from "react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";

import { snapshotMarkup } from "./snapshotMarkup";
import { TeacherLessonPrepPage } from "./TeacherLessonPrepPage";

const state = vi.hoisted(() => ({
  experiment: { data: undefined as unknown, isLoading: false },
}));

vi.mock("@/shared/router", () => ({
  Link: ({ href, children, className }: { href: string; children: ReactNode; className?: string }) => (
    <a href={href} className={className}>
      {children}
    </a>
  ),
}));
vi.mock("../hooks/useExperiments", () => ({ useExperimentSummary: () => state.experiment }));
vi.mock("../hooks/usePendingStudentNotes", () => ({
  usePendingStudentNotes: () => ({ data: [{ plan_version_id: "PV-1" }] }),
}));
vi.mock("../hooks/useStudentNotesMade", () => ({
  useStudentNotesMade: () => ({ data: new Map([["PV-1", 2]]) }),
}));
vi.mock("../hooks/useAssessmentStatus", () => ({
  useAssessmentStatus: () => ({ data: [{ plan_version_id: "PV-1", has_assessment: true, released: false }] }),
}));
const stub = vi.hoisted(() => (name: string) => () => <div data-stub={name} />);
vi.mock("@/features/content/components/LessonContentCard", () => ({
  LessonContentCard: stub("LessonContentCard"),
}));
vi.mock("../components/ExperimentAssessmentGate", () => ({
  ExperimentAssessmentGate: stub("ExperimentAssessmentGate"),
}));
vi.mock("../components/ExperimentBasePackGate", () => ({
  ExperimentBasePackGate: stub("ExperimentBasePackGate"),
}));
vi.mock("../components/ExperimentLessonNoteGate", () => ({
  ExperimentLessonNoteGate: stub("ExperimentLessonNoteGate"),
}));
vi.mock("../components/ExperimentPlanGate", () => ({ ExperimentPlanGate: stub("ExperimentPlanGate") }));
vi.mock("../components/LessonPrepChecklist", () => ({
  LessonPrepChecklist: stub("LessonPrepChecklist"),
}));

const experiment = {
  experiment_id: "EXP-1",
  experiment_code: "E1",
  lesson_title: "Fractions",
  subject_name: "Maths",
  grade_level: "JSS1",
  term: "T1",
  plan_version_id: "PV-1",
  baseline_approved_by: null as string | null,
};

beforeEach(() => {
  state.experiment = { data: experiment, isLoading: false };
});
afterEach(cleanup);

it("draws the loading state", () => {
  state.experiment = { data: undefined, isLoading: true };
  const { container } = render(<TeacherLessonPrepPage experimentId="EXP-1" />);
  expect(snapshotMarkup(container)).toMatchSnapshot();
});

it("draws a lesson whose plan is not accepted", () => {
  const { container } = render(<TeacherLessonPrepPage experimentId="EXP-1" />);
  expect(snapshotMarkup(container)).toMatchSnapshot();
});

it("draws a lesson whose plan is accepted", () => {
  state.experiment = { data: { ...experiment, baseline_approved_by: "T1" }, isLoading: false };
  const { container } = render(<TeacherLessonPrepPage experimentId="EXP-1" />);
  expect(snapshotMarkup(container)).toMatchSnapshot();
});
