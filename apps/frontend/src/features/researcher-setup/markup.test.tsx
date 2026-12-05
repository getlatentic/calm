// @vitest-environment jsdom
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, render } from "@testing-library/react";
import type { ReactNode } from "react";
import { afterEach, expect, it, vi } from "vitest";

import { NewResearchSchoolPage } from "./pages/NewResearchSchoolPage";
import { ResearchSchoolSetupDetailPage } from "./pages/ResearchSchoolSetupDetailPage";

const state = vi.hoisted(() => ({
  school: { data: undefined as unknown, isLoading: false, isError: false },
  workspaces: [] as unknown[],
  classes: [] as unknown[],
  learners: [] as unknown[],
  classesLoading: false,
}));
const idle = { isPending: false, isError: false, mutateAsync: vi.fn(), mutate: vi.fn(), error: null };

vi.mock("./hooks/useSchoolSetup", () => ({
  useResearchSchool: () => state.school,
  useSchoolSetupCatalog: () => ({ data: { grade_levels: [], subjects: [], teachers: [], academic_years: [], suggested_terms: [] } }),
  useSchoolSetupWorkspaces: () => ({ data: state.workspaces }),
  useUpdateResearchSchool: () => idle,
  useCreateSchoolSetupWorkspace: () => idle,
  useSchoolClasses: () => ({ data: state.classes, isLoading: state.classesLoading }),
  useCreateResearchLearner: () => idle,
  useResearchLearners: () => ({ data: { items: state.learners } }),
  useCreateTeacher: () => idle,
  useCreateResearchSchool: () => idle,
}));
vi.mock("@/shared/hooks/useAuthMe", () => ({
  useAuthMe: () => ({ data: { is_research_manager: true } }),
}));
vi.mock("@/shared/router", () => ({
  Link: ({ href, children, className }: { href: string; children: ReactNode; className?: string }) => (
    <a href={href} className={className}>
      {children}
    </a>
  ),
  useRouter: () => ({ push: vi.fn() }),
}));

afterEach(cleanup);

const shot = (ui: React.ReactElement) =>
  render(<QueryClientProvider client={new QueryClient()}>{ui}</QueryClientProvider>).container.innerHTML;

const SCHOOL = { id: "s1", name: "Greenfield", workspace_count: 1 };

it("detail page states", () => {
  const out: string[] = [];
  state.school = { data: undefined, isLoading: true, isError: false };
  out.push(shot(<ResearchSchoolSetupDetailPage schoolId="s1" />));
  cleanup();
  state.school = { data: undefined, isLoading: false, isError: true };
  out.push(shot(<ResearchSchoolSetupDetailPage schoolId="s1" />));
  cleanup();
  state.school = { data: SCHOOL, isLoading: false, isError: false };
  out.push(shot(<ResearchSchoolSetupDetailPage schoolId="s1" section="details" />));
  cleanup();
  state.workspaces = [];
  out.push(shot(<ResearchSchoolSetupDetailPage schoolId="s1" section="classes" />));
  cleanup();
  state.workspaces = [
    { workspace_id: "w1", workspace_name: "JSS1 Maths", class_name: "JSS1", subject_name: "Maths", term: "T1", academic_year: "2026", teacher_name: null },
  ];
  out.push(shot(<ResearchSchoolSetupDetailPage schoolId="s1" section="classes" />));
  cleanup();
  state.classes = [];
  out.push(shot(<ResearchSchoolSetupDetailPage schoolId="s1" section="learners" />));
  cleanup();
  state.classes = [{ id: "c1", name: "JSS1 Gold", grade: "JSS1" }];
  state.learners = [];
  out.push(shot(<ResearchSchoolSetupDetailPage schoolId="s1" section="learners" />));
  cleanup();
  state.learners = [{ student_id: "st1", full_name: "Ada", code: null, track: "Core" }];
  out.push(shot(<ResearchSchoolSetupDetailPage schoolId="s1" section="learners" />));
  expect(out).toMatchSnapshot();
});

it("new school page", () => {
  expect(shot(<NewResearchSchoolPage />)).toMatchSnapshot();
});
