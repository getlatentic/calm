import { useState, type ComponentProps, type FormEvent, type ReactElement } from "react";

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
import { ErrorMessage } from "@/shared/components/ui/ErrorMessage";
import { Input } from "@/shared/components/ui/input";
import { assertNever } from "@/shared/lib/assertNever";

import type { InviteSent, Member, Workspace } from "./api";
import { useWorkspace } from "./useWorkspaces";
import {
  canRemoveMember,
  inviteLine,
  inviteNotice,
  isBusyWith,
  memberDetail,
  memberLabel,
  showOpenInvitations,
} from "./membersModel";
import { resolveMembersView } from "./workspaceViews";
import {
  BoxedList,
  CenteredRow,
  InlineRow,
  InviteRow,
  ItemDetail,
  LinkNotice,
  LinkText,
  ListRow,
  MemberName,
  NoticeText,
  RowText,
  SmallHeading,
  Stack,
  Truncated,
} from "./WorkspaceParts";

function SentLink({ sent }: { sent: InviteSent }) {
  const [copied, setCopied] = useState(false);
  const [copyFailed, setCopyFailed] = useState(false);
  const copy = () => {
    navigator.clipboard.writeText(sent.link).then(
      () => {
        setCopied(true);
        setCopyFailed(false);
      },
      () => {
        setCopied(false);
        setCopyFailed(true);
      },
    );
  };
  const copyLabel = copied ? "Copied" : "Copy link";
  return (
    <LinkNotice>
      <NoticeText>{inviteNotice(sent.invite)}</NoticeText>
      <CenteredRow>
        <LinkText>{sent.link}</LinkText>
        <Button size="sm" variant="outline" onClick={copy}>
          {copyLabel}
        </Button>
      </CenteredRow>
      {copyFailed && (
        <ErrorMessage size="xs" alert>
          The link could not be copied. Select it and copy it by hand.
        </ErrorMessage>
      )}
    </LinkNotice>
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
  const isOpen = member !== null;
  const handleOpenChange = (open: boolean) => {
    if (!open) onCancel();
  };
  const confirm = () => {
    if (member) onConfirm(member);
  };
  return (
    <Dialog open={isOpen} onOpenChange={handleOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Remove {memberLabel(member)} from this workspace?</DialogTitle>
          <DialogDescription>
            They lose access to its classes, and the subjects they teach here are unassigned. You can invite them again later.
          </DialogDescription>
        </DialogHeader>
        <DialogFooter>
          <Button variant="outline" onClick={onCancel}>
            Keep them
          </Button>
          <Button variant="destructive" isLoading={isPending} onClick={confirm}>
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
  const emailInput = {
    type: "email",
    required: true,
    value: email,
    onChange: (event) => setEmail(event.target.value),
    placeholder: "Teacher's email",
    "aria-label": "Teacher's email",
    className: "flex-1",
  } satisfies ComponentProps<typeof Input>;
  return (
    <form onSubmit={submit} className="flex flex-col gap-2">
      <InlineRow>
        <Input {...emailInput} />
        <Button type="submit" size="sm" isLoading={invite.isPending}>
          Invite
        </Button>
      </InlineRow>
      {invite.isError && (
        <ErrorMessage size="xs" alert>
          {errorDetail(invite.error, "The invitation could not be made.")}
        </ErrorMessage>
      )}
      {invite.data && <SentLink key={invite.data.invite.id} sent={invite.data} />}
    </form>
  );
}

type WorkspaceActions = ReturnType<typeof useWorkspace>;

function MemberItem({
  member,
  removable,
  removing,
  onRemove,
}: {
  member: Member;
  removable: boolean;
  removing: boolean;
  onRemove: () => void;
}) {
  return (
    <ListRow>
      <RowText>
        <MemberName>{memberLabel(member)}</MemberName>
        <ItemDetail>{memberDetail(member)}</ItemDetail>
      </RowText>
      {removable && (
        <Button size="sm" variant="ghost" isLoading={removing} onClick={onRemove}>
          Remove
        </Button>
      )}
    </ListRow>
  );
}

function OpenInvitations({ invites, revoke }: { invites: Workspace["invites"]; revoke: WorkspaceActions["revoke"] }) {
  return (
    <Stack gap={2}>
      <SmallHeading>Open invitations</SmallHeading>
      <BoxedList label="Open invitations">
        {invites.map((open) => (
          <InviteRow key={open.id}>
            <Truncated>{inviteLine(open)}</Truncated>
            <Button
              size="sm"
              variant="ghost"
              isLoading={isBusyWith(revoke.isPending, revoke.variables, open.id)}
              onClick={() => revoke.mutate(open.id)}
            >
              Revoke
            </Button>
          </InviteRow>
        ))}
      </BoxedList>
      {revoke.isError && <ErrorMessage alert>{errorDetail(revoke.error, "The invitation could not be revoked.")}</ErrorMessage>}
    </Stack>
  );
}

function MembersBlock({
  workspace,
  owner,
  invite,
  revoke,
  remove,
}: {
  workspace: Workspace;
  owner: boolean;
  invite: WorkspaceActions["invite"];
  revoke: WorkspaceActions["revoke"];
  remove: WorkspaceActions["remove"];
}) {
  const [removing, onRemoving] = useState<Member | null>(null);
  const showInvites = showOpenInvitations(owner, workspace);
  return (
    <Stack gap={6}>
      <BoxedList label="Members">
        {workspace.members.map((member) => (
          <MemberItem
            key={member.user_id}
            member={member}
            removable={canRemoveMember(owner, member)}
            removing={isBusyWith(remove.isPending, remove.variables, member.user_id)}
            onRemove={() => onRemoving(member)}
          />
        ))}
      </BoxedList>
      {remove.isError && <ErrorMessage alert>{errorDetail(remove.error, "The teacher could not be removed.")}</ErrorMessage>}
      <ConfirmRemoval
        member={removing}
        isPending={remove.isPending}
        onCancel={() => onRemoving(null)}
        onConfirm={(member) => remove.mutate(member.user_id, { onSettled: () => onRemoving(null) })}
      />
      {owner && <InviteForm invite={invite} />}
      {showInvites && <OpenInvitations invites={workspace.invites} revoke={revoke} />}
    </Stack>
  );
}

/** A workspace's teachers; its owner invites more, revokes an open invitation, or removes one. */
export function WorkspaceMembers({ workspaceId }: { workspaceId: string }): ReactElement | null {
  const { workspace, isError, invite, revoke, remove } = useWorkspace(workspaceId);
  const view = resolveMembersView({ isError, workspace });
  switch (view.kind) {
    case "failed":
      return <ErrorMessage>The workspace did not load. Refresh to try again.</ErrorMessage>;
    case "loading":
      return null;
    case "members":
      return (
        <MembersBlock
          workspace={view.workspace}
          owner={view.owner}
          invite={invite}
          revoke={revoke}
          remove={remove}
        />
      );
    default:
      return assertNever(view);
  }
}
