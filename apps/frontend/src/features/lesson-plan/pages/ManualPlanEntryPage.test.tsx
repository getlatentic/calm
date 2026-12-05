// @vitest-environment jsdom
import { fireEvent, render, screen } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";

import ManualPlanEntryPage from "./ManualPlanEntryPage";

const state = vi.hoisted(() => ({
  context: { isLoading: false, isError: false, data: undefined as unknown },
  issues: ["Add an objective."],
  create: vi.fn<(variables: unknown, options: { onSuccess: (plan: unknown) => void }) => void>(),
  createExperiment: vi.fn<(variables: unknown, options: { onSuccess: () => void }) => void>(),
  push: vi.fn(),
  createError: null as unknown as Error | null,
}));

vi.mock("../hooks/useManualPlanEntry", () => ({
  useManualPlanContext: () => state.context,
  useCreateManualPlan: () => ({
    mutate: state.create,
    isPending: false,
    isError: Boolean(state.createError),
    error: state.createError,
  }),
  useCreateExperimentManualPlan: () => ({
    mutate: state.createExperiment,
    isPending: false,
    isError: false,
    error: null,
  }),
}));
vi.mock("../manualDraft", async (original) => ({
  ...(await original<typeof import("../manualDraft")>()),
  manualDraftIssues: () => state.issues,
}));
vi.mock("@/shared/router", () => ({ useRouter: () => ({ push: state.push }) }));
vi.mock("../components/ImportFromDocument", () => ({
  ImportFromDocument: ({ onImported }: { onImported: () => void }) => (
    <button type="button" onClick={onImported}>
      Import it
    </button>
  ),
}));
vi.mock("@/shared/components/ui/AttachmentField", () => ({
  AttachmentField: () => <span>Attach the original</span>,
}));

const lesson = {
  session_id: "S-1",
  subject: "Maths",
  grade: "JSS1",
  term: "T1",
  week: 2,
  topic: "Fractions",
  subtopic: "Mixed fractions",
  curriculum_objectives: [
    {
      curriculum_objective_id: "C1",
      objective_text: "Add",
      objective_order: 1,
    },
  ],
};

afterEach(() => {
  vi.clearAllMocks();
  state.context = { isLoading: false, isError: false, data: lesson };
  state.issues = ["Add an objective."];
  state.createError = null;
});

const open = (experimentId?: string) => {
  state.context = { isLoading: false, isError: false, data: lesson };
  return render(
    <ManualPlanEntryPage experimentId={experimentId} initialSessionId="S-1" />,
  );
};

it("shows a skeleton while the lesson loads, and says so when it could not", () => {
  state.context = { isLoading: true, isError: false, data: undefined };
  const view = render(<ManualPlanEntryPage initialSessionId="S-1" />);
  expect(screen.queryByText("Introduction")).toBeNull();

  view.unmount();
  state.context = { isLoading: false, isError: true, data: undefined };
  render(<ManualPlanEntryPage initialSessionId="S-1" />);
  expect(screen.getByText("Could not load that lesson.")).toBeTruthy();
});

it("counts what is left to fill and keeps the button off until nothing is", () => {
  open();

  expect(screen.getByText("1 left to fill")).toBeTruthy();
  const create = screen.getByRole("button", { name: "Create draft plan" });
  expect((create as HTMLButtonElement).disabled).toBe(true);
  expect(screen.queryByText("Before you can create the plan")).toBeNull();
});

it("creates the draft for the lesson and opens its page", () => {
  state.issues = [];
  open();

  expect(screen.getByText("Ready to create")).toBeTruthy();
  fireEvent.click(screen.getByRole("button", { name: "Create draft plan" }));

  expect(state.create).toHaveBeenCalledOnce();
  expect(state.create.mock.calls[0][0]).toMatchObject({ sessionId: "S-1" });
  const { onSuccess } = state.create.mock.calls[0][1];
  onSuccess({ version_id: "LPV-9" });
  expect(state.push).toHaveBeenCalledWith("/app/lesson-plan/LPV-9");
});

it("says why the plan could not be created", () => {
  state.createError = new Error("The lesson already has a plan.");
  open();

  expect(screen.getByText("The lesson already has a plan.")).toBeTruthy();
});

it("shows an experiment's lesson, lists what blocks the plan, and creates it for the experiment", () => {
  const view = open("E-1");

  expect(screen.getByText("Mixed fractions")).toBeTruthy();
  expect(screen.getByText("Maths · JSS1 · T1 · Week 2")).toBeTruthy();
  expect(
    screen.getByText("1 curriculum objective to map your objectives to."),
  ).toBeTruthy();
  expect(screen.getByText("Before you can create the plan")).toBeTruthy();
  expect(
    screen.getByRole("heading", { name: "Enter a teacher-authored plan" }),
  ).toBeTruthy();

  view.unmount();
  state.issues = [];
  open("E-1");
  fireEvent.click(
    screen.getByRole("button", { name: "Create plan & continue to freeze" }),
  );
  expect(state.createExperiment.mock.calls[0][0]).toMatchObject({
    experimentId: "E-1",
    originalDocumentAttachmentId: null,
  });
  state.createExperiment.mock.calls[0][1].onSuccess();
  expect(state.push).toHaveBeenCalledWith("/app/experiment-plans/E-1");
});

it("opens the experiment's plan once a document is imported", () => {
  open("E-1");

  fireEvent.click(screen.getByRole("button", { name: "Import it" }));

  expect(state.push).toHaveBeenCalledWith("/app/experiment-plans/E-1");
});

it("offers no experiment sections on a lesson's own plan", () => {
  open();

  expect(screen.queryByText("Import it")).toBeNull();
  expect(screen.queryByText("Attach the original")).toBeNull();
});
