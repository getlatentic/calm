// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";

import { STAFF_ROLE_LABELS, type UserSummary } from "../types";
import { UserActions } from "./UserActions";

const change = vi.hoisted(() => ({ mutate: vi.fn(), isPending: false, isError: false }));
vi.mock("../hooks/useUsers", () => ({ useChangeUserRole: () => change }));

beforeEach(() => vi.clearAllMocks());
afterEach(cleanup);

const user = (role: string, id = "u-1"): UserSummary => ({
  id,
  auth_id: "google|abc",
  email: "ada@example.org",
  full_name: "Ada Obi",
  role,
  created_at: null,
  rater_id: null,
  student_id: null,
});

it("changes a staff member's role from the row's menu", async () => {
  render(<UserActions user={user("teacher")} currentUserId="me" />);

  fireEvent.click(screen.getByRole("button", { name: "Actions for Ada Obi" }));
  fireEvent.click(await screen.findByRole("menuitem", { name: "Change role" }));
  fireEvent.click(await screen.findByRole("menuitemradio", { name: STAFF_ROLE_LABELS.research_manager }));

  expect(change.mutate).toHaveBeenCalledWith({ userId: "u-1", role: "research_manager" });
});

it("offers no actions for a rater", () => {
  render(<UserActions user={user("rater")} currentUserId="me" />);

  expect(screen.queryByRole("button")).toBeNull();
});

it("offers no actions on your own row", () => {
  render(<UserActions user={user("admin", "me")} currentUserId="me" />);

  expect(screen.queryByRole("button")).toBeNull();
});
