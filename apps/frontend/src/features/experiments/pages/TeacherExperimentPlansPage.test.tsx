import type { ReactNode } from "react";

// @vitest-environment jsdom
import { render } from "@testing-library/react";
import { beforeEach, expect, it, vi } from "vitest";

import { snapshotMarkup } from "./snapshotMarkup";
import { TeacherExperimentPlansPage } from "./TeacherExperimentPlansPage";

const state = vi.hoisted(() => ({
  me: { data: undefined as unknown, isLoading: false },
  lessons: { pending: [] as unknown[], all: [] as unknown[], isLoading: false },
}));

vi.mock("@/shared/router", () => ({
  Link: ({ href, children, className }: { children: ReactNode; className?: string; href: string; }) => (
    <a className={className} href={href}>
      {children}
    </a>
  ),
}));
vi.mock("@/shared/hooks/useAuthMe", () => ({ useAuthMe: () => state.me }));
vi.mock("../hooks/useLessonsToPrepare", () => ({ useLessonsToPrepare: () => state.lessons }));

const lesson = {
  experiment: {
    experiment_id: "EXP-1",
    experiment_code: "E1",
    lesson_title: "Fractions",
    subject_name: "Maths",
    grade_level: "JSS1",
    class_name: "1A",
    term: "T1",
    school_name: "School",
  },
  doneCount: 2,
  total: 5,
  current: { title: "Accept the plan" },
};

beforeEach(() => {
  state.me = { data: { teacher_id: "T1" }, isLoading: false };
  state.lessons = { pending: [lesson], all: [lesson, { ...lesson, current: null }], isLoading: false };
});

it.each([
  ["pending list", "to-prepare"],
  ["all list", "all"],
] as const)("draws the %s", (_name, view) => {
  const { container } = render(<TeacherExperimentPlansPage view={view} />);
  expect(snapshotMarkup(container)).toMatchSnapshot();
});

it("draws the empty states", () => {
  state.lessons = { pending: [], all: [], isLoading: false };
  const view = render(<TeacherExperimentPlansPage view="to-prepare" />);
  expect(snapshotMarkup(view.container)).toMatchSnapshot("pending empty");
  view.unmount();
  const utils = render(<TeacherExperimentPlansPage view="all" />);
  expect(snapshotMarkup(utils.container)).toMatchSnapshot("all empty");
});

it("draws the loading and signed-out states", () => {
  state.lessons = { pending: [], all: [], isLoading: true };
  const view = render(<TeacherExperimentPlansPage view="all" />);
  expect(snapshotMarkup(view.container)).toMatchSnapshot("loading");
  view.unmount();
  state.me = { data: { teacher_id: null }, isLoading: false };
  const utils = render(<TeacherExperimentPlansPage view="all" />);
  expect(snapshotMarkup(utils.container)).toMatchSnapshot("signed out");
});
