// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";

import { STAFF_ROLE_LABELS, type UserSummary } from "../types";
import { ChangeRoleDialog } from "./ChangeRoleDialog";
import { UserActions } from "./UserActions";

const change = vi.hoisted(() => ({ mutate: vi.fn(), isPending: false, isError: false, error: null }));
vi.mock("../hooks/useUsers", () => ({ useChangeUserRole: () => change }));

beforeEach(() => vi.clearAllMocks());
afterEach(cleanup);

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
  const onChangeRole = vi.fn();
  render(<UserActions user={user("teacher")} currentUserId="me" onChangeRole={onChangeRole} />);

  fireEvent.click(screen.getByRole("button", { name: "Actions for Ada Obi" }));
  fireEvent.click(await screen.findByRole("menuitem", { name: "Change role…" }));

  expect(onChangeRole).toHaveBeenCalledWith(expect.objectContaining({ id: "u-1" }));
});

it("offers no actions for a rater or on your own row", () => {
  render(<UserActions user={user("rater")} currentUserId="me" onChangeRole={vi.fn()} />);
  render(<UserActions user={user("admin", "me")} currentUserId="me" onChangeRole={vi.fn()} />);

  expect(screen.queryByRole("button")).toBeNull();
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
