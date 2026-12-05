import type { ReactNode } from "react";

// @vitest-environment jsdom
import { render } from "@testing-library/react";
import { beforeEach, expect, it, vi } from "vitest";

import { snapshotMarkup } from "./snapshotMarkup";
import { StoryNavigatorPage } from "./StoryNavigatorPage";

const state = vi.hoisted(() => ({
  query: { data: undefined as unknown, isLoading: false, isError: false },
}));

vi.mock("@/shared/router", () => ({
  Link: ({ href, children, className }: { children: ReactNode; className?: string; href: string }) => (
    <a className={className} href={href}>
      {children}
    </a>
  ),
}));
vi.mock("../hooks/useExperiments", () => ({ useExperiments: () => state.query }));

const experiment = (id: string, status: string, over: object = {}) => ({
  experiment_id: id,
  experiment_code: `CODE-${id}`,
  lesson_title: `Lesson ${id}`,
  status,
  subject_name: "Maths",
  grade_level: "JSS1",
  class_name: "1A",
  term: "T1",
  school_name: "School",
  ...over,
});

beforeEach(() => {
  state.query = { data: [], isLoading: false, isError: false };
});

const draw = () => {
  const view = render(<StoryNavigatorPage />);
  const snapshot = snapshotMarkup(view.container);
  view.unmount();
  return snapshot;
};

it("draws the loading, error and empty states", () => {
  state.query = { data: undefined, isLoading: true, isError: false };
  expect(draw()).toMatchSnapshot("loading");
  state.query = { data: undefined, isLoading: false, isError: true };
  expect(draw()).toMatchSnapshot("error");
  expect(draw()).toMatchSnapshot("empty");
});

it("draws experiments grouped by scheme of work", () => {
  state.query = {
    data: [
      experiment("1", "succeeded"),
      experiment("2", "running"),
      experiment("3", "failed", { lesson_title: null }),
      experiment("4", "draft", {
        subject_name: null,
        grade_level: null,
        class_name: null,
        term: null,
        school_name: null,
      }),
    ],
    isLoading: false,
    isError: false,
  };
  expect(draw()).toMatchSnapshot();
});
