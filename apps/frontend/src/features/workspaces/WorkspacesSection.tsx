import { useState, type FormEvent } from "react";

import { errorDetail } from "@/shared/api/errors";
import { Button } from "@/shared/components/ui/button";
import { Input } from "@/shared/components/ui/input";

import type { InviteSent, WorkspaceSummary } from "./api";
import { WorkspaceClassList } from "./WorkspaceClassList";
import { WorkspacePluginList } from "./WorkspacePluginList";
import { useMyWorkspaces, useWorkspace } from "./useWorkspaces";

const day = (iso: string) => new Date(iso).toLocaleDateString(undefined, { day: "numeric", month: "short" });

function SentLink({ sent }: { sent: InviteSent }) {
  const [copied, setCopied] = useState(false);
  const copy = async () => {
    await navigator.clipboard.writeText(sent.link);
    setCopied(true);
  };
  return (
    <div className="flex flex-col gap-2 border border-border bg-muted p-3">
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
          className="h-auto flex-1 rounded-none px-3 py-2 text-sm text-foreground"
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

function WorkspacePanel({ summary }: { summary: WorkspaceSummary }) {
  const { workspace, isError, invite, revoke, remove } = useWorkspace(summary.id);
  const owner = summary.role === "owner";
  if (isError) return <p className="text-sm text-destructive">{summary.name} could not be loaded.</p>;
  return (
    <article className="flex flex-col gap-4 border border-border bg-card p-4">
      <header className="flex items-baseline justify-between gap-3">
        <h3 className="text-sm font-semibold text-foreground">{summary.name}</h3>
        <span className="text-xs text-muted-foreground">{owner ? "Owner" : "Teacher"}</span>
      </header>
      <ul className="flex flex-col divide-y divide-border" aria-label={`Members of ${summary.name}`}>
        {(workspace?.members ?? []).map((member) => (
          <li key={member.user_id} className="flex items-center justify-between gap-3 py-2">
            <div className="flex min-w-0 flex-col">
              <span className="truncate text-sm text-foreground">{member.name || member.email}</span>
              <span className="truncate text-xs text-muted-foreground">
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
      {owner && workspace && workspace.invites.length > 0 ? (
        <ul className="flex flex-col gap-1" aria-label="Open invitations">
          {workspace.invites.map((open) => (
            <li key={open.id} className="flex items-center justify-between gap-3 text-xs text-muted-foreground">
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
      ) : null}
      <WorkspaceClassList workspaceId={summary.id} members={workspace?.members ?? []} />
      <WorkspacePluginList workspaceId={summary.id} />
    </article>
  );
}

/** The workspaces the teacher belongs to; an owner invites teachers into theirs. */
export function WorkspacesSection() {
  const { data: workspaces } = useMyWorkspaces();
  if (!workspaces || workspaces.length === 0) return null;
  return (
    <section aria-label="Workspaces" className="flex flex-col gap-3">
      <h2 className="text-[11px] font-semibold uppercase tracking-[0.12em] text-muted-foreground/70">
        Workspaces
      </h2>
      {workspaces.map((workspace) => (
        <WorkspacePanel key={workspace.id} summary={workspace} />
      ))}
    </section>
  );
}
