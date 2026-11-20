import { useState, type FormEvent } from "react";

import { errorDetail } from "@/shared/api/errors";
import { Button } from "@/shared/components/ui/button";
import { Input } from "@/shared/components/ui/input";

import type { InviteSent } from "./api";
import { useWorkspace } from "./useWorkspaces";

const day = (iso: string) => new Date(iso).toLocaleDateString(undefined, { day: "numeric", month: "short" });

function SentLink({ sent }: { sent: InviteSent }) {
  const [copied, setCopied] = useState(false);
  const copy = async () => {
    await navigator.clipboard.writeText(sent.link);
    setCopied(true);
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
    </div>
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
      {invite.data ? <SentLink sent={invite.data} /> : null}
    </form>
  );
}

/** A workspace's teachers; its owner invites more, revokes an open invitation, or removes one. */
export function WorkspaceMembers({ workspaceId }: { workspaceId: string }) {
  const { workspace, isError, invite, revoke, remove } = useWorkspace(workspaceId);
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
                onClick={() => remove.mutate(member.user_id)}
              >
                Remove
              </Button>
            ) : null}
          </li>
        ))}
      </ul>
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
        </div>
      ) : null}
    </div>
  );
}
