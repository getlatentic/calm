import type { ReactNode } from "react";

// @vitest-environment jsdom
import { fireEvent, render, screen } from "@testing-library/react";
import { beforeEach, expect, it, vi } from "vitest";

import { NewExperimentPage } from "./NewExperimentPage";
import { snapshotMarkup } from "./snapshotMarkup";

const state = vi.hoisted(() => ({
  search: "",
  create: { isPending: false, isError: false, error: null as unknown },
  studies: [] as unknown[],
  workspaces: [] as unknown[],
  lessons: { data: [] as unknown[], isLoading: false },
}));

vi.mock("@/shared/router", () => ({
  Link: ({ href, children, className }: { children: ReactNode; className?: string; href: string; }) => (
    <a className={className} href={href}>
      {children}
    </a>
  ),
  useRouter: () => ({ push: () => undefined }),
  useSearchParams: () => new URLSearchParams(state.search),
}));
vi.mock("@/shared/components/ui/option-select", () => ({
  OptionSelect: ({
    id,
    options,
    value,
    onValueChange,
    placeholder,
    disabled,
  }: {
    disabled?: boolean;
    id: string;
    onValueChange: (value: string) => void;
    options: { label: string; value: string; }[];
    placeholder: string;
    value: null | string;
  }) => (
    <select disabled={disabled} id={id} value={value ?? ""} onChange={(e) => onValueChange(e.target.value)}>
      <option value="">{placeholder}</option>
      {options.map((option) => (
        <option key={option.value} value={option.value}>
          {option.label}
        </option>
      ))}
    </select>
  ),
}));
vi.mock("../hooks/useExperiments", () => ({
  useCreateExperiment: () => ({ ...state.create, mutateAsync: () => undefined }),
  useExperimentWorkspaces: () => ({ data: state.workspaces }),
  useExperimentWorkspaceLessons: () => state.lessons,
}));
vi.mock("../hooks/useInvestigations", () => ({ useInvestigations: () => ({ data: state.studies }) }));

const workspace = {
  school_id: "S1",
  school_name: "School One",
  teacher_workspace_id: "W1",
  class_name: "1A",
  subject_name: "Maths",
  term: "T1",
  teacher_name: "Ada",
};

beforeEach(() => {
  state.search = "";
  state.create = { isPending: false, isError: false, error: null };
  state.studies = [
    { investigation_id: "I1", title: "Study One", investigation_code: "ST1", status: "running" },
    { investigation_id: "I2", title: "Done", investigation_code: "ST2", status: "ended" },
  ];
  state.workspaces = [workspace];
  state.lessons = {
    data: [
      { lesson_period_id: "L1", week_number: 2, lesson_title: "Lesson", lesson_subtitle: "Fractions" },
      { lesson_period_id: "L2", week_number: 3, lesson_title: "Lesson", lesson_subtitle: null },
    ],
    isLoading: false,
  };
});

it("draws the form without a study chosen", () => {
  const { container } = render(<NewExperimentPage />);
  expect(snapshotMarkup(container)).toMatchSnapshot();
});

it("draws the form for a study chosen beforehand, with a failed create", () => {
  state.search = "investigationId=I1&schoolId=S1";
  state.create = { isPending: false, isError: true, error: new Error("Nope") };
  const { container } = render(<NewExperimentPage />);
  expect(snapshotMarkup(container)).toMatchSnapshot();
});

it("draws a workspace with a lesson picked and one without lessons", async () => {
  const view = render(<NewExperimentPage />);
  fireEvent.change(screen.getByLabelText(/Workspace/), { target: { value: "W1" } });
  fireEvent.change(await screen.findByLabelText(/Lesson/), { target: { value: "L1" } });
  expect(snapshotMarkup(view.container)).toMatchSnapshot("lesson picked");
  state.lessons = { data: [], isLoading: false };
  view.rerender(<NewExperimentPage />);
  expect(snapshotMarkup(view.container)).toMatchSnapshot("no lessons");
});
