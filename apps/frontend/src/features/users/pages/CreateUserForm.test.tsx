// @vitest-environment jsdom
import { fireEvent, render, screen } from "@testing-library/react";
import { expect, it, vi } from "vitest";

import { pickOption } from "@/shared/testing/pickOption";

import { CreateUserForm } from "./CreateUserForm";

const state = vi.hoisted(() => ({
  create: { isPending: false, isError: false, error: null as unknown, mutateAsync: vi.fn() },
}));
vi.mock("../hooks/useUsers", () => ({
  useCreateUser: () => state.create,
  usePickableLearners: () => ({
    isLoading: false,
    data: [{ student_id: "s1", full_name: "Ada", class_name: "JSS1", code: "x" }],
  }),
}));

const strip = (html: string) => html.replace(/\s(id|aria-controls|aria-labelledby|for)="[^"]*"/g, "");

it("create user form states", async () => {
  const out: string[] = [];
  const view = render(<CreateUserForm onCancel={() => {}} onSuccess={() => {}} />);
  out.push(strip(view.container.innerHTML));
  await pickOption(screen.getByRole("combobox", { name: "Role" }), "Rater");
  out.push(strip(view.container.innerHTML));
  await pickOption(screen.getByRole("combobox", { name: "Role" }), "Student");
  out.push(strip(view.container.innerHTML));
  state.create = { ...state.create, isError: true, error: new Error("taken"), isPending: true };
  view.rerender(<CreateUserForm onCancel={() => {}} onSuccess={() => {}} />);
  out.push(strip(view.container.innerHTML));
  expect(out).toMatchSnapshot();
});

it("sends no code, only whether to make one, and shows the code it gets back", async () => {
  state.create = {
    ...state.create,
    isError: false,
    isPending: false,
    mutateAsync: vi.fn().mockResolvedValue({ access_code: "calm_new" }),
  };
  const onSuccess = vi.fn();
  render(<CreateUserForm onCancel={() => {}} onSuccess={onSuccess} />);

  fireEvent.change(screen.getByLabelText("Email"), { target: { value: "r@example.org" } });
  fireEvent.click(screen.getByRole("checkbox", { name: /Give an access code/ }));
  fireEvent.submit(screen.getByRole("button", { name: "Create user" }));

  expect(await screen.findByRole("status")).toHaveProperty("textContent", "calm_new");
  expect(state.create.mutateAsync).toHaveBeenCalledWith(expect.objectContaining({ access_code: true }));
  expect(onSuccess).not.toHaveBeenCalled();
  fireEvent.submit(screen.getByRole("button", { name: "Done" }));
  expect(onSuccess).toHaveBeenCalled();
});
