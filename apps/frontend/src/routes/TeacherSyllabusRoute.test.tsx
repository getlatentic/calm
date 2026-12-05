// @vitest-environment jsdom
import { render } from "@testing-library/react";
import { expect, it, vi } from "vitest";

import { TeacherSyllabusRoute } from "./TeacherSyllabusRoute";

const state = vi.hoisted(() => ({ workspace: null as unknown }));
vi.mock("@/features/curriculum/components/SyllabusBrowser", () => ({ SyllabusBrowser: () => <p>browser</p> }));
vi.mock("@/features/curriculum/components/SyllabusEditDialogs", () => ({
  EditWeekModal: () => null,
  EditDayModal: () => null,
}));
vi.mock("@/features/curriculum/hooks/useSyllabusMutations", () => ({
  useSyllabusMutations: () => ({ deleteDay: { mutate: vi.fn() } }),
}));
vi.mock("@/features/teaching-workspace/context/TeachingWorkspaceContext", () => ({
  useTeachingWorkspace: () => ({ currentWorkspace: state.workspace }),
}));
vi.mock("@/features/teaching-workspace/lib/labels", () => ({
  formatTeachingWorkspaceLabel: () => "JSS1 Gold · Maths",
}));

const htmlOf = (ui: React.ReactElement) => {
  const view = render(ui);
  const html = view.container.innerHTML;
  view.unmount();
  return html;
};

it("syllabus route", () => {
  state.workspace = null;
  const none = htmlOf(<TeacherSyllabusRoute />);
  state.workspace = { term: "First Term" };
  const open = htmlOf(<TeacherSyllabusRoute />);
  expect([none, open]).toMatchSnapshot();
});
