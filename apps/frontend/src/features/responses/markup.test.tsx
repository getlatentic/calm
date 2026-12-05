// @vitest-environment jsdom
import { fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router";
import { expect, it, vi } from "vitest";

import { pickOption } from "@/shared/testing/pickOption";

import { ResponseEntryForm } from "./components/ResponseEntryForm";
import OnBehalfEntryPage from "./pages/OnBehalfEntryPage";

const state = vi.hoisted(() => ({
  context: { data: undefined as unknown, isLoading: false, isError: false },
  klass: { data: { class_id: "c1" }, isLoading: false },
  roster: { data: undefined as unknown, isLoading: false },
  enter: { isPending: false, isError: false, error: null as unknown as Error | null, mutate: vi.fn() },
}));
vi.mock("./hooks/useOnBehalf", () => ({
  useOnBehalfContext: () => state.context,
  useExperimentClass: () => state.klass,
  useClassRoster: () => state.roster,
  useEnterOnBehalfResponses: () => state.enter,
}));
vi.mock("@/shared/components/ui/AttachmentField", () => ({
  AttachmentField: ({ label }: { label: string }) => <div>{label}</div>,
}));

const strip = (html: string) => html.replace(/\s(id|aria-controls|aria-labelledby|for)="[^"]*"/g, "");
const items = [{ item_id: "i1", stem: "2+2?", options: { A: "3", B: "4" } }];
const objectives = [
  { lesson_objective_id: "o1", objective_text: "Add" },
  { lesson_objective_id: "o2", objective_text: null },
];
const questions = [
  { id: "q1", lesson_objective_id: "o1", question: "6+2x3", model_answer: "12" },
  { id: "q2", lesson_objective_id: "o2", question: "", model_answer: "" },
];

function form(withItems: boolean, qs = questions) {
  return render(
    <ResponseEntryForm
      classwork={{ questions: qs, onChange: () => {} }}
      lesson={{ items: withItems ? items : [], objectives }}
      studentName="Ada"
      submission={{ busy: false, onSubmit: () => {} }}
    />,
  );
}

it("entry form modes", () => {
  const out: string[] = [];
  let view = form(true);
  out.push(strip(view.container.innerHTML));
  fireEvent.click(screen.getByRole("button", { name: "Marked work" }));
  out.push(strip(view.container.innerHTML));
  fireEvent.click(screen.getByRole("radio", { name: "Incorrect" }));
  out.push(strip(view.container.innerHTML));
  fireEvent.click(screen.getByRole("button", { name: "Score only" }));
  out.push(strip(view.container.innerHTML));
  view.unmount();
  view = form(false, []);
  fireEvent.click(screen.getByRole("button", { name: "Marked work" }));
  out.push(strip(view.container.innerHTML));
  expect(out).toMatchSnapshot();
});

const shot = () => {
  const view = render(
    <MemoryRouter>
      <OnBehalfEntryPage experimentId="e1" planVersionId="p1" />
    </MemoryRouter>,
  );
  const html = strip(view.container.innerHTML);
  view.unmount();
  return html;
};

it("on-behalf page states", async () => {
  const out: string[] = [];
  state.context = { data: undefined, isLoading: true, isError: false };
  state.roster = { data: undefined, isLoading: false };
  out.push(shot());
  state.context = { data: undefined, isLoading: false, isError: true };
  out.push(shot());
  state.context = { data: { items: [], objectives, submitted_student_ids: [] }, isLoading: false, isError: false };
  state.roster = {
    data: {
      items: [
        { student_id: "s1", full_name: "Ada" },
        { student_id: "s2", full_name: "Bo" },
      ],
    },
    isLoading: false,
  };
  out.push(shot());
  state.context = {
    data: { items, objectives, submitted_student_ids: ["s1", "s2"] },
    isLoading: false,
    isError: false,
  };
  out.push(shot());
  state.context = { data: { items, objectives, submitted_student_ids: ["s2"] }, isLoading: false, isError: false };
  state.enter = { ...state.enter, isError: true, error: new Error("nope") };
  const view = render(
    <MemoryRouter>
      <OnBehalfEntryPage experimentId="e1" planVersionId="p1" />
    </MemoryRouter>,
  );
  await pickOption(screen.getByRole("combobox", { name: /Student/ }), "Ada");
  out.push(strip(view.container.innerHTML));
  expect(out).toMatchSnapshot();
});
