// @vitest-environment jsdom
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen } from "@testing-library/react";
import { type ReactNode } from "react";
import { useForm } from "react-hook-form";
import { MemoryRouter } from "react-router";
import { expect, it, vi } from "vitest";

import type { LearnerFormState, LearnerProfile, LearnerResults } from "./types";

import { LearnerDetails } from "./components/LearnerDetails";
import { LearnerFilters } from "./components/LearnerFilters";
import { LearnerHeader } from "./components/LearnerHeader";
import { LearnerOverview } from "./components/LearnerOverview";
import { LearnerLessons } from "./components/LearnerResults";
import { RecentTrend, ScoreBar, StandingBadge } from "./components/LearnerScores";
import { ResetSignIn } from "./components/ResetSignIn";
import { ScoresChart } from "./components/ScoresChart";
import { SignInCardView } from "./components/SignInCardView";
import { StudentForm } from "./components/StudentForm";
import { learnerOverview } from "./lib/learnerOverview";
import { SignInCardsPage } from "./pages/SignInCardsPage";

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
  useTeachingWorkspace: () => ({
    currentWorkspace: { class_id: "c1", id: "w", class_name: "JSS1 Gold", grade: "JSS1", term: "T1" },
  }),
}));
vi.mock("@/features/teaching-workspace/lib/labels", () => ({ formatClassLabel: () => "JSS1 Gold" }));

const wrap = ({ children }: { children: ReactNode }) => (
  <QueryClientProvider client={new QueryClient()}>
    <MemoryRouter>{children}</MemoryRouter>
  </QueryClientProvider>
);
const shot = (ui: React.ReactElement) => {
  const view = render(ui, { wrapper: wrap });
  const html = view.container.innerHTML;
  view.unmount();
  return html;
};

function FormHarness(props: { error: null | string; fields: string[]; selected: null | string }) {
  const form = useForm<LearnerFormState>({
    defaultValues: {
      code: "ST-1",
      full_name: "Ada",
      grade: "JSS1",
      track: "",
      class_id: "",
      field_of_study: "",
      trade_subject: "",
      field_core_subjects: [],
      language_level: "",
      pace_preference: "",
      time_budget_minutes: "30",
    },
  });
  return (
    <StudentForm
      classOptions={[{ value: "c1", label: "JSS1 Gold" }]}
      form={form}
      status={{ isBusy: false, selectedLearnerId: props.selected, formError: props.error }}
      subjects={{
        fieldOptions: props.fields,
        tradeSubjects: ["Catering"],
        fieldsOfStudy: ["Science"],
        toggleCoreSubject: () => {},
        selectedCoreSubjects: props.fields.slice(0, 1),
        subjectSummary: props.fields,
        onFieldOfStudyChange: () => {},
      }}
      onSubmit={async () => {}}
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
  const fresh = shot(<FormHarness error="Bad" fields={[]} selected={null} />);
  const edit = shot(<FormHarness error={null} fields={["Maths", "Physics"]} selected="ST-1" />);
  expect([fresh, edit]).toMatchSnapshot();
});

it("learner details, header, reset, card", () => {
  const details = shot(<LearnerDetails learner={LEARNER} />);
  const header = [shot(<LearnerHeader band="extend" line="JSS1 · ada01" name="Ada Obi" />), ""];
  header[1] = shot(<LearnerHeader band={null} line={undefined} name="Ada Obi" />);
  const reset = shot(<ResetSignIn learnerId="ST-1" />);
  const card = shot(<SignInCardView fullName="Ada" password={null} username="ada01" />);
  expect([details, ...header, reset, card]).toMatchSnapshot();
});

it("sign-in cards page", () => {
  state.signIns = {
    data: [
      { learner_id: "1", full_name: "Ada", username: "ada01", starting_password: "obi" },
      { learner_id: "2", full_name: "Bo", username: null, starting_password: null },
    ],
    isLoading: false,
    isError: false,
  };
  const ok = shot(<SignInCardsPage />);
  state.signIns = { data: undefined, isLoading: false, isError: true };
  const failed = shot(<SignInCardsPage />);
  expect([ok, failed]).toMatchSnapshot();
  expect(screen).toBeDefined();
});

const RESULTS: LearnerResults = {
  student_id: "ST-1",
  full_name: "Chinedu Eze",
  tests: [
    {
      lesson_period_id: "p2",
      lesson_title: "Week 3 · Fractions",
      band: "remediate",
      correct: 3,
      out_of: 10,
      taken_at: "2026-11-10T00:00:00Z",
    },
    {
      lesson_period_id: "p1",
      lesson_title: "Week 2 · Decimals",
      band: "reinforce",
      correct: 6,
      out_of: 10,
      taken_at: "2026-11-03T00:00:00Z",
    },
  ],
  objectives: [
    {
      objective_text: "Students will be able to add fractions",
      lesson_period_id: "p2",
      lesson_title: "Week 3 · Fractions",
      band: "remediate",
      correct: 1,
      out_of: 4,
    },
  ],
  lessons: [
    {
      lesson_period_id: "p2",
      lesson_title: "Week 3 · Fractions",
      correct: 3,
      out_of: 10,
      band: "remediate",
      revision_note: "to_review",
      revision_note_id: "N-2",
    },
    {
      lesson_period_id: "p1",
      lesson_title: "Week 2 · Decimals",
      correct: 6,
      out_of: 10,
      band: "reinforce",
      revision_note: "approved",
      revision_note_id: null,
    },
    {
      lesson_period_id: "p0",
      lesson_title: "Week 1",
      correct: null,
      out_of: null,
      band: null,
      revision_note: "waiting_for_test",
      revision_note_id: null,
    },
  ],
};

it("learner results parts", () => {
  const out: string[] = [];
  out.push(shot(<LearnerOverview firstName="Chinedu" overview={learnerOverview(RESULTS)} studentId="ST-1" />));
  out.push(
    shot(
      <LearnerOverview
        firstName="Chinedu"
        overview={learnerOverview({ ...RESULTS, tests: [], objectives: [], lessons: [] })}
        studentId="ST-1"
      />,
    ),
  );
  out.push(shot(<LearnerLessons lessons={RESULTS.lessons} />));
  out.push(shot(<LearnerLessons lessons={[]} />));
  out.push(shot(<ScoresChart history={RESULTS.tests} />));
  out.push(
    shot(
      <LearnerFilters
        classSize={5}
        counts={{ remediate: 2, reinforce: 0, extend: 1, untested: 2 }}
        notesToReview={1}
        value="all"
        onChange={() => {}}
      />,
    ),
  );
  out.push(
    shot(
      <>
        <ScoreBar score={RESULTS.tests[0]} />
        <RecentTrend recent={RESULTS.tests} />
        <RecentTrend recent={[]} />
        <StandingBadge learner={{ last_test: null } as never} />
      </>,
    ),
  );
  expect(out).toMatchSnapshot();
});
