import type { ReactNode } from "react";

// @vitest-environment jsdom
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, renderHook, waitFor } from "@testing-library/react";
import { expect, it, vi } from "vitest";

import { useResearchLearnerDirectory } from "./useResearchLearnerDirectory";

const listResearchLearners = vi.fn((_filters: unknown) =>
  Promise.resolve({ items: [], total: 0, page: 1, page_size: 50 }),
);

vi.mock("../api", () => ({
  getResearchLearnerExperimentContext: () =>
    Promise.resolve({
      experiment_code: "EXP-1",
      school_id: "school-1",
      teacher_workspace_id: "ws-1",
      class_id: "class-1",
    }),
  listResearchLearnerSchools: () => Promise.resolve([]),
  listResearchLearnerClasses: () => Promise.resolve([]),
  listResearchLearnerWorkspaces: () =>
    Promise.resolve([
      { teacher_workspace_id: "ws-1", workspace_name: "JSS1 Gold", class_id: "class-1", grade_level: "JSS1" },
      { teacher_workspace_id: "ws-2", workspace_name: "SS2 Blue", class_id: "class-2", grade_level: "SS2" },
    ]),
  listResearchLearners: (filters: unknown) => listResearchLearners(filters),
}));

function renderDirectory() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  const wrapper = ({ children }: { children: ReactNode }) => (
    <QueryClientProvider client={client}>{children}</QueryClientProvider>
  );
  return renderHook(() => useResearchLearnerDirectory({ experimentId: "EXP-1" }), { wrapper });
}

it("starts from the experiment's school, workspace, class and year", async () => {
  const { result } = renderDirectory();

  await waitFor(() => expect(result.current.grade).toBe("JSS1"));
  expect(result.current.schoolId).toBe("school-1");
  expect(result.current.selectedWorkspaceId).toBe("ws-1");
  expect(result.current.classId).toBe("class-1");
});

it("takes the class and year of the workspace chosen, then keeps the admin's own choice", async () => {
  const { result } = renderDirectory();
  await waitFor(() => expect(result.current.grade).toBe("JSS1"));

  act(() => result.current.chooseClass("class-9"));
  act(() => result.current.chooseWorkspace("ws-2"));
  expect([result.current.classId, result.current.grade]).toEqual(["class-2", "SS2"]);

  act(() => result.current.chooseGrade("SS3"));
  expect(result.current.grade).toBe("SS3");
  await waitFor(() =>
    expect(listResearchLearners).toHaveBeenLastCalledWith(
      expect.objectContaining({ grade: "SS3", classId: "class-2", page: 1 }),
    ),
  );
});
