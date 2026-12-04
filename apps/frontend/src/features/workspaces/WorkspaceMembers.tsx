import { useState, type FormEvent } from "react";

import { errorDetail } from "@/shared/api/errors";
import { Button } from "@/shared/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/shared/components/ui/dialog";
import { Input } from "@/shared/components/ui/input";

import type { InviteSent, Member } from "./api";
import { useWorkspace } from "./useWorkspaces";

const day = (iso: string) => new Date(iso).toLocaleDateString(undefined, { day: "numeric", month: "short" });

function SentLink({ sent }: { sent: InviteSent }) {
  const [copied, setCopied] = useState(false);
  const [copyFailed, setCopyFailed] = useState(false);
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(sent.link);
      setCopied(true);
      setCopyFailed(false);
    } catch {
      setCopied(false);
      setCopyFailed(true);
    }
  };
  return (
    <div className="flex flex-col gap-2 rounded-lg border bg-muted p-3">
      <p className="text-xs text-muted-foreground">
        {sent.invite.emailed ? `Emailed to ${sent.invite.email}.` : `Not emailed. Send ${sent.invite.email} this link:`}
      </p>
      <div className="flex items-center gap-2">
        <code className="min-w-0 flex-1 truncate text-xs text-foreground">{sent.link}</code>
        <Button size="sm" variant="outline" onClick={() => void copy()}>
          {copied ? "Copied" : "Copy link"}
        </Button>
      </div>
      {copyFailed ? (
        <p role="alert" className="text-xs text-destructive">
          The link could not be copied. Select it and copy it by hand.
        </p>
      ) : null}
    </div>
  );
}

function ConfirmRemoval({
  member,
  isPending,
  onCancel,
  onConfirm,
}: {
  member: Member | null;
  isPending: boolean;
  onCancel: () => void;
  onConfirm: (member: Member) => void;
}) {
  return (
    <Dialog open={member !== null} onOpenChange={(open) => (open ? undefined : onCancel())}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Remove {member?.name || member?.email} from this workspace?</DialogTitle>
          <DialogDescription>
            They lose access to its classes, and the subjects they teach here are unassigned. You can invite them again later.
          </DialogDescription>
        </DialogHeader>
        <DialogFooter>
          <Button variant="outline" onClick={onCancel}>
            Keep them
          </Button>
          <Button variant="destructive" isLoading={isPending} onClick={() => member && onConfirm(member)}>
            Remove
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function InviteForm({ invite }: { invite: ReturnType<typeof useWorkspace>["invite"] }) {
  const [email, setEmail] = useState("");
  const submit = (event: FormEvent) => {
    event.preventDefault();
    invite.mutate(email.trim(), { onSuccess: () => setEmail("") });
  };
  return (
    <form onSubmit={submit} className="flex flex-col gap-2">
      <div className="flex gap-2">
        <Input
          type="email"
          required
          value={email}
          onChange={(event) => setEmail(event.target.value)}
          placeholder="Teacher's email"
          aria-label="Teacher's email"
          className="flex-1"
        />
        <Button type="submit" size="sm" isLoading={invite.isPending}>
          Invite
        </Button>
      </div>
      {invite.isError ? (
        <p role="alert" className="text-xs text-destructive">
          {errorDetail(invite.error, "The invitation could not be made.")}
        </p>
      ) : null}
      {invite.data ? <SentLink key={invite.data.invite.id} sent={invite.data} /> : null}
    </form>
  );
}

/** A workspace's teachers; its owner invites more, revokes an open invitation, or removes one. */
export function WorkspaceMembers({ workspaceId }: { workspaceId: string }) {
  const { workspace, isError, invite, revoke, remove } = useWorkspace(workspaceId);
  const [removing, setRemoving] = useState<Member | null>(null);
  if (isError) return <p className="text-sm text-destructive">The workspace did not load. Refresh to try again.</p>;
  if (!workspace) return null;
  const owner = workspace.role === "owner";
  return (
    <div className="flex flex-col gap-6">
      <ul className="flex flex-col divide-y rounded-lg border" aria-label="Members">
        {workspace.members.map((member) => (
          <li key={member.user_id} className="flex items-center justify-between gap-3 px-4 py-3">
            <div className="flex min-w-0 flex-col">
              <span className="truncate text-sm font-medium text-foreground">{member.name || member.email}</span>
              <span className="truncate text-sm text-muted-foreground">
                {member.role === "owner" ? "Owner" : "Teacher"}
                {member.email ? ` · ${member.email}` : ""}
              </span>
            </div>
            {owner && member.role !== "owner" ? (
              <Button
                size="sm"
                variant="ghost"
                isLoading={remove.isPending && remove.variables === member.user_id}
                onClick={() => setRemoving(member)}
              >
                Remove
              </Button>
            ) : null}
          </li>
        ))}
      </ul>
      {remove.isError ? (
        <p role="alert" className="text-sm text-destructive">
          {errorDetail(remove.error, "The teacher could not be removed.")}
        </p>
      ) : null}
      <ConfirmRemoval
        member={removing}
        isPending={remove.isPending}
        onCancel={() => setRemoving(null)}
        onConfirm={(member) => remove.mutate(member.user_id, { onSettled: () => setRemoving(null) })}
      />
      {owner ? <InviteForm invite={invite} /> : null}
      {owner && workspace.invites.length > 0 ? (
        <div className="flex flex-col gap-2">
          <h3 className="text-sm font-medium text-foreground">Open invitations</h3>
          <ul className="flex flex-col divide-y rounded-lg border" aria-label="Open invitations">
            {workspace.invites.map((open) => (
              <li key={open.id} className="flex items-center justify-between gap-3 px-4 py-2 text-sm text-muted-foreground">
                <span className="truncate">
                  {open.email} · until {day(open.expires_at)}
                </span>
                <Button
                  size="sm"
                  variant="ghost"
                  isLoading={revoke.isPending && revoke.variables === open.id}
                  onClick={() => revoke.mutate(open.id)}
                >
                  Revoke
                </Button>
              </li>
            ))}
          </ul>
          {revoke.isError ? (
            <p role="alert" className="text-sm text-destructive">
              {errorDetail(revoke.error, "The invitation could not be revoked.")}
            </p>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}
