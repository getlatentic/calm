// @vitest-environment jsdom
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";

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

afterEach(cleanup);
const strip = (html: string) => html.replace(/\s(id|aria-controls|aria-labelledby|for)="[^"]*"/g, "");

it("create user form states", async () => {
  const out: string[] = [];
  const view = render(<CreateUserForm onSuccess={() => {}} onCancel={() => {}} />);
  out.push(strip(view.container.innerHTML));
  await pickOption(screen.getByRole("combobox", { name: "Role" }), "Rater");
  out.push(strip(view.container.innerHTML));
  await pickOption(screen.getByRole("combobox", { name: "Role" }), "Student");
  out.push(strip(view.container.innerHTML));
  state.create = { ...state.create, isError: true, error: new Error("taken"), isPending: true };
  view.rerender(<CreateUserForm onSuccess={() => {}} onCancel={() => {}} />);
  out.push(strip(view.container.innerHTML));
  expect(out).toMatchSnapshot();
});
