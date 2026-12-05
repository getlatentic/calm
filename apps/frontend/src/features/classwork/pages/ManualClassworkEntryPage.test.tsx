// @vitest-environment jsdom
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import type { ReactNode } from "react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";

import ManualClassworkEntryPage from "./ManualClassworkEntryPage";

const api = vi.hoisted(() => ({
  fetchClassworkContext: vi.fn(),
  createExperimentManualClasswork: vi.fn(),
  deriveMisconceptions: vi.fn(),
  fetchClassworkCoverage: vi.fn(),
}));
vi.mock("../api/manualClasswork", () => api);
vi.mock("@/shared/router", () => ({
  Link: ({ href, children }: { href: string; children: ReactNode }) => <a href={href}>{children}</a>,
}));

const lesson = (over: object = {}) => ({
  plan_version_id: "pv1",
  subject: "Maths",
  topic: "Fractions",
  subtopic: "Adding fractions",
  objectives: [
    { lesson_objective_id: "lop01", objective_text: "Add like fractions" },
    { lesson_objective_id: "lop02", objective_text: null },
  ],
  knowledge_components: [],
  items: [
    {
      item_id: "i1",
      lesson_objective_id: "lop01",
      stem: "1/4 + 1/4 = ?",
      options: { A: "1/2", B: "2/8", C: "1/8" },
      correct_option: "A",
      option_misconceptions: { B: "adds_denominators" },
    },
  ],
  released: false,
  ...over,
});

const coverage = {
  plan_version_id: "pv1",
  total_items: 1,
  objectives: [
    { lesson_objective_id: "lop01", item_count: 1, has_items: true },
    { lesson_objective_id: "lop02", item_count: 0, has_items: false },
  ],
  objectives_without_items: ["lop02"],
};

function wrapper({ children }: { children: ReactNode }) {
  return (
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      {children}
    </QueryClientProvider>
  );
}
const open = () => render(<ManualClassworkEntryPage experimentId="ex1" planVersionId="pv1" />, { wrapper });

beforeEach(() => vi.clearAllMocks());
afterEach(cleanup);

it("shows a loading state, then says the lesson did not load when it fails", async () => {
  api.fetchClassworkContext.mockRejectedValue(new Error("offline"));
  open();
  expect(screen.getByRole("status", { name: "Loading lesson" })).toBeTruthy();
  expect(await screen.findByText("Could not load this lesson's classwork.")).toBeTruthy();
});

it("locks the form once the assessment is released", async () => {
  api.fetchClassworkContext.mockResolvedValue(lesson({ released: true }));
  open();
  expect(await screen.findByText("Locked")).toBeTruthy();
  expect(screen.queryByRole("button", { name: "Save classwork" })).toBeNull();
  expect(screen.getByRole("link", { name: "← Back to lesson preparation" }).getAttribute("href")).toBe(
    "/app/experiment-plans/ex1",
  );
});

it("starts from one blank item and lists what stops the save", async () => {
  api.fetchClassworkContext.mockResolvedValue(lesson({ items: [] }));
  open();
  expect(await screen.findByText("Item 1")).toBeTruthy();
  expect(screen.getByText("Item 1: tag it to a lesson objective.")).toBeTruthy();
  expect(screen.getByRole("button", { name: "Save classwork" }).hasAttribute("disabled")).toBe(true);
  expect(screen.getByRole("button", { name: "Suggest misconceptions" }).hasAttribute("disabled")).toBe(true);
});

it("opens the saved items, saves them and shows which objectives have none", async () => {
  api.fetchClassworkContext.mockResolvedValue(lesson());
  api.createExperimentManualClasswork.mockResolvedValue(coverage);
  open();
  expect(((await screen.findByDisplayValue("1/4 + 1/4 = ?")) as HTMLTextAreaElement).value).toBe("1/4 + 1/4 = ?");

  fireEvent.click(screen.getByRole("button", { name: "Save classwork" }));

  expect(await screen.findByText(/^Saved — 1 item across 2 objectives/)).toBeTruthy();
  expect(screen.getByText("no items — no diagnostic signal")).toBeTruthy();
  expect(screen.getByText(/1 objective have no classwork/)).toBeTruthy();
  expect(api.createExperimentManualClasswork).toHaveBeenCalledWith("ex1", [
    expect.objectContaining({ stem: "1/4 + 1/4 = ?", options: { A: "1/2", B: "2/8", C: "1/8" }, option_misconceptions: { B: "adds_denominators" } }),
  ]);
});

it("says the save failed instead of showing nothing", async () => {
  api.fetchClassworkContext.mockResolvedValue(lesson());
  api.createExperimentManualClasswork.mockRejectedValue(new Error("save failed"));
  open();
  await screen.findByText("Item 1");
  fireEvent.click(screen.getByRole("button", { name: "Save classwork" }));
  expect(await screen.findByText("save failed")).toBeTruthy();
});

it("adds and removes items", async () => {
  api.fetchClassworkContext.mockResolvedValue(lesson());
  open();
  await screen.findByText("Item 1");
  fireEvent.click(screen.getByRole("button", { name: "+ Add item" }));
  expect(screen.getByText("Item 2")).toBeTruthy();
  fireEvent.click(screen.getAllByRole("button", { name: "Remove" })[1]);
  expect(screen.queryByText("Item 2")).toBeNull();
});

it("fills the suggested misconceptions into the item they were asked for", async () => {
  api.fetchClassworkContext.mockResolvedValue(lesson());
  api.deriveMisconceptions.mockResolvedValue({ items: [{ option_misconceptions: { C: "drops_denominator" } }] });
  open();
  await screen.findByText("Item 1");

  fireEvent.click(screen.getByRole("button", { name: "Suggest misconceptions" }));

  const field = (await screen.findByLabelText("Misconception for option C")) as HTMLInputElement;
  await waitFor(() => expect(field.value).toBe("drops_denominator"));
  expect((screen.getByLabelText("Misconception for option B") as HTMLInputElement).value).toBe("adds_denominators");
});

it("keeps what the teacher typed while the suggestions were loading", async () => {
  api.fetchClassworkContext.mockResolvedValue(lesson());
  let answer: ((value: unknown) => void) | undefined;
  api.deriveMisconceptions.mockReturnValue(
    new Promise((resolve) => {
      answer = resolve;
    }),
  );
  open();
  await screen.findByText("Item 1");

  fireEvent.click(screen.getByRole("button", { name: "Suggest misconceptions" }));
  fireEvent.change(screen.getByDisplayValue("1/4 + 1/4 = ?"), { target: { value: "2/4 + 1/4 = ?" } });
  answer?.({ items: [{ option_misconceptions: { C: "drops_denominator" } }] });

  await waitFor(() =>
    expect((screen.getByLabelText("Misconception for option C") as HTMLInputElement).value).toBe("drops_denominator"),
  );
  expect(screen.getByDisplayValue("2/4 + 1/4 = ?")).toBeTruthy();
});

it("says the suggestions failed", async () => {
  api.fetchClassworkContext.mockResolvedValue(lesson());
  api.deriveMisconceptions.mockRejectedValue(new Error("x"));
  open();
  await screen.findByText("Item 1");
  fireEvent.click(screen.getByRole("button", { name: "Suggest misconceptions" }));
  expect(await screen.findByText(/Could not suggest misconceptions/)).toBeTruthy();
});
