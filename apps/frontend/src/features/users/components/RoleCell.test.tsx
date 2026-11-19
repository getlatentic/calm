// @vitest-environment jsdom
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";

import { pickOption } from "@/shared/testing/pickOption";

import { STAFF_ROLE_LABELS, type UserSummary } from "../types";
import { RoleCell } from "./RoleCell";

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

it("changes a staff member's role from the menu", async () => {
  render(<RoleCell user={user("teacher")} currentUserId="me" />);

  await pickOption(
    screen.getByRole("combobox", { name: "Role for Ada Obi" }),
    STAFF_ROLE_LABELS.research_manager
  );

  expect(change.mutate).toHaveBeenCalledWith({ userId: "u-1", role: "research_manager" });
});

it("shows a rater's role without a menu", () => {
  render(<RoleCell user={user("rater")} currentUserId="me" />);

  expect(screen.queryByRole("combobox")).toBeNull();
  expect(screen.getByText("rater")).toBeTruthy();
});

it("shows your own role without a menu", () => {
  render(<RoleCell user={user("admin", "me")} currentUserId="me" />);

  expect(screen.queryByRole("combobox")).toBeNull();
});
