// @vitest-environment jsdom
import { cleanup, render } from "@testing-library/react";
import type { ReactNode } from "react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";

import ExperimentStoryPage from "./ExperimentStoryPage";
import { snapshotMarkup } from "./snapshotMarkup";

const state = vi.hoisted(() => ({
  experiment: { data: undefined as unknown },
  comparison: { data: undefined as unknown },
  tally: { data: undefined as unknown, isSuccess: true },
  story: { data: undefined as unknown },
  classwork: { data: undefined as unknown },
}));

const stubs = vi.hoisted(() => ({
  show: (name: string) => (props: Record<string, unknown>) => (
    <div data-stub={name}>{JSON.stringify(Object.keys(props))}</div>
  ),
}));

vi.mock("@/shared/components/ui/Picker", () => ({
  Picker: ({ options }: { options: { label: string }[] }) => (
    <div data-stub="picker">{options.map((option) => option.label).join("|")}</div>
  ),
}));
vi.mock("../components/JourneySlides", () => ({
  JourneySlides: ({
    slides,
    controls,
  }: {
    slides: { title: string; subtitle?: string; body: ReactNode }[];
    controls: ReactNode;
  }) => (
    <div data-stub="slides">
      <div data-controls>{controls}</div>
      {slides.map((slide) => (
        <section key={slide.title} data-title={slide.title} data-subtitle={slide.subtitle}>
          {slide.body}
        </section>
      ))}
    </div>
  ),
}));
vi.mock("@/features/study-classwork/ClassworkByObjective", () => ({
  ClassworkByObjective: stubs.show("ClassworkByObjective"),
}));
vi.mock("@/features/study-classwork/useLearnerClasswork", () => ({
  useLearnerClasswork: () => state.classwork,
}));
vi.mock("@/features/study-ratings/StudyLessonResults", () => ({
  StudyLessonResults: stubs.show("StudyLessonResults"),
}));
vi.mock("@/features/study-ratings/useStudyRatings", () => ({ useStudyRatingsTally: () => state.tally }));
vi.mock("../components/charts/EvaluationCharts", () => ({ EvaluationCharts: stubs.show("EvaluationCharts") }));
vi.mock("../components/JourneyDiagnostic", () => ({ JourneyDiagnostic: stubs.show("JourneyDiagnostic") }));
vi.mock("../components/JourneyPack", () => ({ JourneyPack: stubs.show("JourneyPack") }));
vi.mock("../components/LearnerStateTable", () => ({ LearnerStateTable: stubs.show("LearnerStateTable") }));
vi.mock("@calm/react", () => ({ SectionCompare: stubs.show("SectionCompare") }));
vi.mock("../components/StoryLessonPlan", () => ({ StoryLessonPlan: stubs.show("StoryLessonPlan") }));
vi.mock("../components/StoryRatings", () => ({ StoryRatings: stubs.show("StoryRatings") }));
vi.mock("../hooks/useDiagnosticQuestions", () => ({ useDiagnosticQuestions: () => ({ data: { objectives: [] } }) }));
vi.mock("../hooks/useExperiments", () => ({ useExperiment: () => state.experiment }));
vi.mock("../hooks/useExperimentComparison", () => ({ useExperimentComparison: () => state.comparison }));
vi.mock("../hooks/useExperimentResults", () => ({
  useExperimentRatings: () => ({ data: { total_ratings: 1 } }),
  useExperimentStatistics: () => ({ data: {} }),
}));
vi.mock("../hooks/useExperimentStory", () => ({ useExperimentStory: () => state.story }));

const bands = [
  {
    learner_id: "L2",
    band: "extend",
    base: { topic: "T" },
    personalised: { topic: "T" },
  },
  { learner_id: "L1", band: "remediate", base: { topic: "Fractions" }, personalised: null },
];

beforeEach(() => {
  state.experiment = {
    data: {
      plan_version_id: "PV-1",
      lesson_title: "Fractions",
      executions: [
        { hypothesis: "H2", focal_cases: [{ learner_id: "L2", learner_state_snapshot: {} }] },
      ],
    },
  };
  state.comparison = { data: { h2_bands: bands, h1: [{ condition_code: "C3", manifest: { topic: "x" } }] } };
  state.tally = { data: [], isSuccess: true };
  state.story = {
    data: {
      curriculum: { subject: "Maths", grade: "JSS1", term: "T1", week: 3, topic: "Number", subtopic: "Fractions" },
      lesson_plan: { lesson_plan_objectives: [{ lesson_objective_id: "O1", objective_text: "Add" }] },
    },
  };
  state.classwork = { data: undefined };
});
afterEach(cleanup);

const draw = () => snapshotMarkup(render(<ExperimentStoryPage experimentId="EXP-1" />).container);

it("draws a learner with class work and two notes", () => {
  state.classwork = { data: { questions: [{ id: 1 }] } };
  expect(draw()).toMatchSnapshot();
});

it("draws a learner from the diagnostic, with the study's ratings", () => {
  state.tally = { data: [{ plan_version_id: "PV-1" }], isSuccess: true };
  expect(draw()).toMatchSnapshot();
});

it("draws a lesson with no focal learner and no curriculum", () => {
  state.comparison = { data: { h2_bands: [], h1: [] } };
  state.story = { data: undefined };
  state.experiment = { data: undefined };
  expect(draw()).toMatchSnapshot();
});
