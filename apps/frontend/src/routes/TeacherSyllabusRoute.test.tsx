// @vitest-environment jsdom
import { cleanup, render } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";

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
vi.mock("@/features/teaching-workspace/lib/labels", () => ({ formatTeachingWorkspaceLabel: () => "JSS1 Gold · Maths" }));

afterEach(cleanup);

it("syllabus route", () => {
  state.workspace = null;
  const none = render(<TeacherSyllabusRoute />).container.innerHTML;
  cleanup();
  state.workspace = { term: "First Term" };
  const open = render(<TeacherSyllabusRoute />).container.innerHTML;
  expect([none, open]).toMatchSnapshot();
});
