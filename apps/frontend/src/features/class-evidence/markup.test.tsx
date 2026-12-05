// @vitest-environment jsdom
import { render } from "@testing-library/react";
import { MemoryRouter } from "react-router";
import { expect, it, vi } from "vitest";

import { LearnerAnswersSection } from "./components/LearnerAnswersSection";
import { StudyResultsSection } from "./components/StudyResultsSection";
import { LessonEvidencePage } from "./pages/LessonEvidencePage";
import { LessonLearnerEvidencePage } from "./pages/LessonLearnerEvidencePage";

const state = vi.hoisted(() => ({
  evidence: { learners: [] as unknown[], isLoading: false, isError: false },
  learner: { data: null as unknown, isLoading: false, isError: false },
  studyResults: { data: { imported: false, learners: [] as unknown[] }, isLoading: false },
  answers: { data: null as unknown, isLoading: false, isError: false },
  standIns: { isSuccess: false, isError: false, isPending: false, error: null as unknown as Error | null },
  sourcesError: false,
  importError: null as unknown as Error | null,
}));

vi.mock("./hooks/useLessonEvidence", () => ({ useLessonEvidence: () => state.evidence }));
vi.mock("@/features/lesson-home/hooks/useLessonHome", () => ({
  useLessonHome: () => ({
    lesson: { title: "Mixed fractions", week: 2 },
    planVersionId: "V-1",
    rows: { plan: {}, materials: [], learners: [] },
  }),
}));
vi.mock("@/features/learners/hooks/useLearnerResults", () => ({
  useLearnerResults: () => state.learner,
}));
vi.mock("./hooks/useStudyResults", () => ({
  useStudyResults: () => state.studyResults,
  useStudySources: () => ({
    data: state.sourcesError
      ? []
      : [{ plan_version_id: "V-1", lesson_title: "Mixed fractions", learners: 12, fits: true }],
    isLoading: false,
    isError: state.sourcesError,
  }),
  useStandIns: () => ({ mutate: vi.fn(), data: { made: [1, 2] }, ...state.standIns }),
  useImportStudyResults: () => ({
    mutate: vi.fn(),
    isPending: false,
    isError: state.importError !== null,
    error: state.importError,
  }),
  useLearnerAnswers: () => state.answers,
}));

const shot = (ui: React.ReactElement) => render(<MemoryRouter>{ui}</MemoryRouter>).container.innerHTML;

const learnerA = {
  student_id: "S-1",
  full_name: "Adaeze O.",
  last_test: { lesson_title: "F", band: "remediate", correct: 2, out_of: 5, taken_at: "" },
};
const learnerB = { student_id: "S-2", full_name: "Kelechi N.", last_test: null };
const studyLearner = {
  student_id: "st1",
  full_name: "Study One",
  band: "extend",
  correct: 3,
  out_of: 4,
  teacher_total: 9,
  objectives: [{ misconceptions: ["ADD_FIRST"] }],
};

it("evidence page: list, empty, error, loading", () => {
  state.evidence = { learners: [learnerA, learnerB], isLoading: false, isError: false };
  const list = shot(<LessonEvidencePage lessonPeriodId="P-1" />);
  state.evidence = { learners: [], isLoading: false, isError: true };
  const failed = shot(<LessonEvidencePage lessonPeriodId="P-1" />);
  state.evidence = { learners: [], isLoading: true, isError: false };
  const loading = shot(<LessonEvidencePage lessonPeriodId="P-1" />);
  expect([list, failed, loading]).toMatchSnapshot();
});

const results = {
  student_id: "S-1",
  full_name: "Student Two",
  tests: [
    {
      lesson_period_id: "P-1",
      lesson_title: "C",
      band: "remediate",
      correct: 1,
      out_of: 4,
      taken_at: "",
      entered_by: "Teacher",
    },
  ],
  objectives: [
    { lesson_period_id: "P-1", lesson_title: "C", objective_text: "Order", band: "remediate", correct: 0, out_of: 2 },
  ],
  lessons: [
    {
      lesson_period_id: "P-1",
      lesson_title: "C",
      correct: 1,
      out_of: 4,
      band: "remediate",
      revision_note: "to_review",
      revision_note_id: "AT-9",
    },
  ],
};

it("learner evidence page: result, no result, failed", () => {
  state.answers = { data: { source: "missed_only", answers: [] }, isLoading: false, isError: false };
  state.learner = { data: results, isLoading: false, isError: false };
  const full = shot(<LessonLearnerEvidencePage lessonPeriodId="P-1" studentId="S-1" />);
  state.learner = { data: { ...results, tests: [], objectives: [], lessons: [] }, isLoading: false, isError: false };
  const none = shot(<LessonLearnerEvidencePage lessonPeriodId="P-1" studentId="S-1" />);
  state.learner = { data: null, isLoading: false, isError: true };
  const failed = shot(<LessonLearnerEvidencePage lessonPeriodId="P-1" studentId="S-1" />);
  expect([full, none, failed]).toMatchSnapshot();
});

it("answers section", () => {
  state.answers = {
    data: {
      source: "missed_only",
      answers: [
        {
          objective_text: "O",
          question: "Q1",
          student_answer: "24",
          correct_answer: "12",
          correct: false,
          misconception: "ADD",
        },
        {
          objective_text: "O",
          question: "Q2",
          student_answer: "",
          correct_answer: "5",
          correct: true,
          misconception: null,
        },
      ],
    },
    isLoading: false,
    isError: false,
  };
  const ok = shot(<LearnerAnswersSection lessonPeriodId="P-1" studentId="S-1" />);
  state.answers = { data: null, isLoading: false, isError: true };
  const failed = shot(<LearnerAnswersSection lessonPeriodId="P-1" studentId="S-1" />);
  expect([ok, failed]).toMatchSnapshot();
});

it("study results: import, no sources, imported with stand-ins", () => {
  const props = {
    lessonPeriodId: "P-1",
    planApproved: true,
    lesson: { title: "Algebra", week: 9 },
    classLearners: [
      { student_id: "S-1", full_name: "Adaeze O.", answered: false },
      { student_id: "S-2", full_name: "Kelechi N.", answered: true },
    ],
  };
  state.studyResults = { data: { imported: false, learners: [] }, isLoading: false };
  state.importError = new Error("boom");
  const importing = shot(<StudyResultsSection {...props} />);
  state.importError = null;
  state.sourcesError = true;
  const noSources = shot(<StudyResultsSection {...props} />);
  state.sourcesError = false;
  state.studyResults = { data: { imported: true, learners: [studyLearner] }, isLoading: false };
  const imported = shot(<StudyResultsSection {...props} />);
  state.standIns.isSuccess = true;
  const made = shot(<StudyResultsSection {...props} />);
  state.standIns = { isSuccess: false, isError: true, isPending: false, error: new Error("x") };
  const standInError = shot(<StudyResultsSection {...props} />);
  expect([importing, noSources, imported, made, standInError]).toMatchSnapshot();
});
