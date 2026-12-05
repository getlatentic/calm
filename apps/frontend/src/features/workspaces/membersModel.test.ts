import { describe, expect, it } from "vitest";

import type { Member, Workspace } from "./api";

import {
  canRemoveMember,
  inviteNotice,
  isBusyWith,
  memberDetail,
  memberLabel,
  showOpenInvitations,
} from "./membersModel";

const member = (over: Partial<Member>): Member => ({
  user_id: "u1",
  name: "Ada",
  email: "ada@example.com",
  role: "teacher",
  joined_at: "2026-01-01",
  ...over,
});

describe("members", () => {
  it("labels a member by name, then email", () => {
    expect(memberLabel(member({}))).toBe("Ada");
    expect(memberLabel(member({ name: "" }))).toBe("ada@example.com");
    expect(memberLabel(null)).toBeUndefined();
  });

  it("describes role and email", () => {
    expect(memberDetail(member({ role: "owner" }))).toBe("Owner · ada@example.com");
    expect(memberDetail(member({ email: null }))).toBe("Teacher");
  });

  it("lets only an owner remove, and never an owner", () => {
    expect(canRemoveMember(true, member({}))).toBe(true);
    expect(canRemoveMember(true, member({ role: "owner" }))).toBe(false);
    expect(canRemoveMember(false, member({}))).toBe(false);
  });

  it("shows open invitations to an owner when there are some", () => {
    const withInvites = { invites: [{}] } as unknown as Workspace;
    const without = { invites: [] } as unknown as Workspace;
    expect(showOpenInvitations(true, withInvites)).toBe(true);
    expect(showOpenInvitations(true, without)).toBe(false);
    expect(showOpenInvitations(false, withInvites)).toBe(false);
  });

  it("is busy only for the item being changed", () => {
    expect(isBusyWith(true, "u1", "u1")).toBe(true);
    expect(isBusyWith(true, "u2", "u1")).toBe(false);
    expect(isBusyWith(false, "u1", "u1")).toBe(false);
  });

  it("says whether the invitation was emailed", () => {
    expect(inviteNotice({ emailed: true, email: "a@b.c" })).toBe("Emailed to a@b.c.");
    expect(inviteNotice({ emailed: false, email: "a@b.c" })).toBe("Not emailed. Send a@b.c this link:");
  });
});
