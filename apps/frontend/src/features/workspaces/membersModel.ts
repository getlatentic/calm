import { firstText } from "@/shared/lib/firstText";

import type { Invite, Member, Workspace } from "./api";

const day = (iso: string) => new Date(iso).toLocaleDateString(undefined, { day: "numeric", month: "short" });

/** A person is shown by name, or by email when they have no name. */
export const memberLabel = (member: null | Pick<Member, "email" | "name"> | undefined) =>
  firstText(member?.name, member?.email);

export const memberDetail = (member: Member) => {
  const role = member.role === "owner" ? "Owner" : "Teacher";
  const email = member.email ? ` · ${member.email}` : "";
  return `${role}${email}`;
};

export const inviteLine = (invite: Pick<Invite, "email" | "expires_at">) =>
  `${invite.email} · until ${day(invite.expires_at)}`;

/** Only an owner removes members, and never an owner. */
export const canRemoveMember = (isOwner: boolean, member: Member) => isOwner && member.role !== "owner";

export const showOpenInvitations = (isOwner: boolean, workspace: Workspace) =>
  isOwner && workspace.invites.length > 0;

/** True while a mutation is running for this one item. */
export const isBusyWith = (pending: boolean, variables: unknown, id: string) => pending && variables === id;

export const inviteNotice = (invite: Pick<Invite, "email" | "emailed">) =>
  invite.emailed ? `Emailed to ${invite.email}.` : `Not emailed. Send ${invite.email} this link:`;
