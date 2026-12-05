// @vitest-environment jsdom
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, render, screen } from "@testing-library/react";
import { type ReactNode } from "react";
import { MemoryRouter } from "react-router";
import { useForm } from "react-hook-form";
import { afterEach, expect, it, vi } from "vitest";

import { LearnerDetails } from "./components/LearnerDetails";
import { LearnerHeader } from "./components/LearnerHeader";
import { ResetSignIn } from "./components/ResetSignIn";
import { SignInCardView } from "./components/SignInCardView";
import { StudentForm } from "./components/StudentForm";
import { SignInCardsPage } from "./pages/SignInCardsPage";
import type { LearnerFormState, LearnerProfile, LearnerResults } from "./types";

import { learnerOverview } from "./lib/learnerOverview";
import { LearnerFilters } from "./components/LearnerFilters";
import { LearnerOverview } from "./components/LearnerOverview";
import { LearnerLessons } from "./components/LearnerResults";
import { RecentTrend, ScoreBar, StandingBadge } from "./components/LearnerScores";
import { ScoresChart } from "./components/ScoresChart";

const state = vi.hoisted(() => ({ signIns: { data: undefined as unknown, isLoading: false, isError: false } }));
vi.mock("@tanstack/react-query", async (original) => {
  const real = await original<typeof import("@tanstack/react-query")>();
  return {
    ...real,
    useQuery: (options: { queryKey: unknown[] }) =>
      options.queryKey[0] === "class-sign-ins" ? state.signIns : real.useQuery(options as never),
  };
});
vi.mock("@/features/teaching-workspace/context/TeachingWorkspaceContext", () => ({
  useTeachingWorkspace: () => ({ currentWorkspace: { class_id: "c1", id: "w", class_name: "JSS1 Gold", grade: "JSS1", term: "T1" } }),
}));
vi.mock("@/features/teaching-workspace/lib/labels", () => ({ formatClassLabel: () => "JSS1 Gold" }));

afterEach(cleanup);

const wrap = ({ children }: { children: ReactNode }) => (
  <QueryClientProvider client={new QueryClient()}>
    <MemoryRouter>{children}</MemoryRouter>
  </QueryClientProvider>
);
const shot = (ui: React.ReactElement) => render(ui, { wrapper: wrap }).container.innerHTML;

function FormHarness(props: { selected: string | null; error: string | null; fields: string[] }) {
  const form = useForm<LearnerFormState>({
    defaultValues: { code: "ST-1", full_name: "Ada", grade: "JSS1", track: "", class_id: "", field_of_study: "", trade_subject: "", field_core_subjects: [], language_level: "", pace_preference: "", time_budget_minutes: "30" },
  });
  return (
    <StudentForm
      form={form}
      onSubmit={async () => {}}
      status={{ isBusy: false, selectedLearnerId: props.selected, formError: props.error }}
      classOptions={[{ value: "c1", label: "JSS1 Gold" }]}
      subjects={{
        fieldOptions: props.fields,
        tradeSubjects: ["Catering"],
        fieldsOfStudy: ["Science"],
        toggleCoreSubject: () => {},
        selectedCoreSubjects: props.fields.slice(0, 1),
        subjectSummary: props.fields,
        onFieldOfStudyChange: () => {},
      }}
    />
  );
}

const LEARNER = {
  student_id: "ST-1",
  sign_in_id: "ada01",
  class_name: "JSS1 Gold",
  grade: "JSS1",
  track: null,
  field_of_study: "Science",
  field_core_subjects: ["Maths", "Physics"],
  trade_subject: null,
} as unknown as LearnerProfile;

it("student form", () => {
  const fresh = shot(<FormHarness selected={null} error="Bad" fields={[]} />);
  cleanup();
  const edit = shot(<FormHarness selected="ST-1" error={null} fields={["Maths", "Physics"]} />);
  expect([fresh, edit]).toMatchSnapshot();
});

it("learner details, header, reset, card", () => {
  const details = shot(<LearnerDetails learner={LEARNER} />);
  cleanup();
  const header = [shot(<LearnerHeader name="Ada Obi" line="JSS1 · ada01" band="extend" />), ""];
  cleanup();
  header[1] = shot(<LearnerHeader name="Ada Obi" line={undefined} band={null} />);
  cleanup();
  const reset = shot(<ResetSignIn learnerId="ST-1" />);
  cleanup();
  const card = shot(<SignInCardView fullName="Ada" username="ada01" password={null} />);
  expect([details, ...header, reset, card]).toMatchSnapshot();
});

it("sign-in cards page", () => {
  state.signIns = { data: [{ learner_id: "1", full_name: "Ada", username: "ada01", starting_password: "obi" }, { learner_id: "2", full_name: "Bo", username: null, starting_password: null }], isLoading: false, isError: false };
  const ok = shot(<SignInCardsPage />);
  cleanup();
  state.signIns = { data: undefined, isLoading: false, isError: true };
  const failed = shot(<SignInCardsPage />);
  expect([ok, failed]).toMatchSnapshot();
  expect(screen).toBeDefined();
});

const RESULTS: LearnerResults = {
  student_id: "ST-1",
  full_name: "Chinedu Eze",
  tests: [
    { lesson_period_id: "p2", lesson_title: "Week 3 · Fractions", band: "remediate", correct: 3, out_of: 10, taken_at: "2026-11-10T00:00:00Z" },
    { lesson_period_id: "p1", lesson_title: "Week 2 · Decimals", band: "reinforce", correct: 6, out_of: 10, taken_at: "2026-11-03T00:00:00Z" },
  ],
  objectives: [
    { objective_text: "Students will be able to add fractions", lesson_period_id: "p2", lesson_title: "Week 3 · Fractions", band: "remediate", correct: 1, out_of: 4 },
  ],
  lessons: [
    { lesson_period_id: "p2", lesson_title: "Week 3 · Fractions", correct: 3, out_of: 10, band: "remediate", revision_note: "to_review", revision_note_id: "N-2" },
    { lesson_period_id: "p1", lesson_title: "Week 2 · Decimals", correct: 6, out_of: 10, band: "reinforce", revision_note: "approved", revision_note_id: null },
    { lesson_period_id: "p0", lesson_title: "Week 1", correct: null, out_of: null, band: null, revision_note: "waiting_for_test", revision_note_id: null },
  ],
};

it("learner results parts", () => {
  const out: string[] = [];
  out.push(shot(<LearnerOverview overview={learnerOverview(RESULTS)} studentId="ST-1" firstName="Chinedu" />));
  cleanup();
  out.push(shot(<LearnerOverview overview={learnerOverview({ ...RESULTS, tests: [], objectives: [], lessons: [] })} studentId="ST-1" firstName="Chinedu" />));
  cleanup();
  out.push(shot(<LearnerLessons lessons={RESULTS.lessons} />));
  cleanup();
  out.push(shot(<LearnerLessons lessons={[]} />));
  cleanup();
  out.push(shot(<ScoresChart history={RESULTS.tests} />));
  cleanup();
  out.push(shot(<LearnerFilters value="all" onChange={() => {}} classSize={5} counts={{ remediate: 2, reinforce: 0, extend: 1, untested: 2 }} notesToReview={1} />));
  cleanup();
  out.push(shot(<><ScoreBar score={RESULTS.tests[0]} /><RecentTrend recent={RESULTS.tests} /><RecentTrend recent={[]} /><StandingBadge learner={{ last_test: null } as never} /></>));
  expect(out).toMatchSnapshot();
});
