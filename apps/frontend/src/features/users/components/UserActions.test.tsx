// @vitest-environment jsdom
import { fireEvent, render, screen } from "@testing-library/react";
import { beforeEach, expect, it, vi } from "vitest";

import { STAFF_ROLE_LABELS, type UserSummary } from "../types";
import { ChangeRoleDialog } from "./ChangeRoleDialog";
import { NewAccessCodeDialog } from "./NewAccessCodeDialog";
import { UserActions } from "./UserActions";

const change = vi.hoisted(() => ({ mutate: vi.fn(), isPending: false, isError: false, error: null }));
const issue = vi.hoisted(() => ({
  mutate: vi.fn(),
  isPending: false,
  isError: false,
  error: null,
  data: undefined as undefined | { access_code: string },
}));
vi.mock("../hooks/useUsers", () => ({ useChangeUserRole: () => change, useIssueAccessCode: () => issue }));

beforeEach(() => {
  vi.clearAllMocks();
  issue.data = undefined;
});

const actions = () => ({ onChangeRole: vi.fn(), onNewAccessCode: vi.fn() });

const user = (role: string, id = "u-1"): UserSummary => ({
  id,
  sign_in_method: "google",
  email: "ada@example.org",
  full_name: "Ada Obi",
  role,
  created_at: null,
  rater_id: null,
  student_id: null,
});

it("offers Change role from a staff member's row menu", async () => {
  const handlers = actions();
  render(<UserActions actions={handlers} currentUserId="me" user={user("teacher")} />);

  fireEvent.click(screen.getByRole("button", { name: "Actions for Ada Obi" }));
  fireEvent.click(await screen.findByRole("menuitem", { name: "Change role…" }));

  expect(handlers.onChangeRole).toHaveBeenCalledWith(expect.objectContaining({ id: "u-1" }));
});

it("offers a new access code, but not Change role, for a rater", async () => {
  const handlers = actions();
  render(<UserActions actions={handlers} currentUserId="me" user={user("rater")} />);

  fireEvent.click(screen.getByRole("button", { name: "Actions for Ada Obi" }));
  fireEvent.click(await screen.findByRole("menuitem", { name: "New access code…" }));

  expect(screen.queryByRole("menuitem", { name: "Change role…" })).toBeNull();
  expect(handlers.onNewAccessCode).toHaveBeenCalledWith(expect.objectContaining({ id: "u-1" }));
});

it("makes a code only when asked, then shows it once", () => {
  const view = render(<NewAccessCodeDialog user={user("rater")} onClose={vi.fn()} />);
  expect(screen.queryByRole("status")).toBeNull();

  fireEvent.click(screen.getByRole("button", { name: "Make code" }));
  expect(issue.mutate).toHaveBeenCalledWith("u-1");

  issue.data = { access_code: "calm_abc" };
  view.rerender(<NewAccessCodeDialog user={user("rater")} onClose={vi.fn()} />);
  expect(screen.getByRole("status").textContent).toBe("calm_abc");
  expect(screen.getByRole("button", { name: "Done" })).toBeTruthy();
});

it("changes the role only when Save is pressed", () => {
  render(<ChangeRoleDialog user={user("teacher")} onClose={vi.fn()} />);

  expect(screen.getByText("Change Ada Obi's role")).toBeTruthy();
  expect((screen.getByRole("button", { name: "Save" }) as HTMLButtonElement).disabled).toBe(true);
  fireEvent.click(screen.getByRole("radio", { name: STAFF_ROLE_LABELS.research_manager }));
  expect(change.mutate).not.toHaveBeenCalled();

  fireEvent.click(screen.getByRole("button", { name: "Save" }));

  expect(change.mutate).toHaveBeenCalledWith({ userId: "u-1", role: "research_manager" }, expect.anything());
});
