import type { ReactElement, ReactNode } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import { GoogleButton } from "@/features/home/components/landing/GoogleButton";
import { useGoogleSignIn } from "@/features/home/hooks/useGoogleSignIn";
import { errorDetail } from "@/shared/api/errors";
import { Wordmark } from "@/shared/brand/Wordmark";
import { Button } from "@/shared/components/ui/button";
import { ErrorMessage } from "@/shared/components/ui/ErrorMessage";
import { assertNever } from "@/shared/lib/assertNever";
import { useAuthMe } from "@/shared/hooks/useAuthMe";
import { Link, useParams, useRouter } from "@/shared/router";

import { acceptInvite, getInvite, type InvitePreview } from "./api";
import { resolveInvitation, resolveInvitePage, type InvitePageView } from "./workspaceViews";
import { ContentSkeleton } from "@/shared/components/loading/LoadingSkeletons";
import { InviteHeading, InviteLayout, InviteText, MutedNote, Stack } from "./WorkspaceParts";

const CLOSED: Record<Exclude<InvitePreview["status"], "pending">, string> = {
  accepted: "This invitation has been accepted.",
  revoked: "This invitation was withdrawn.",
  expired: "This invitation has expired. Ask for a new one.",
};

function InvitationCard({ invite, children }: { invite: InvitePreview; children: ReactNode }) {
  return (
    <Stack gap={4}>
      <InviteText>
        {invite.invited_by} invited {invite.email} to <strong>{invite.workspace}</strong>.
      </InviteText>
      {children}
    </Stack>
  );
}

function JoinFailure({ failed, error }: { failed: boolean; error: unknown }) {
  if (!failed) return null;
  return <ErrorMessage alert>{errorDetail(error, "You could not join.")}</ErrorMessage>;
}

function Invitation({ token }: { token: string }): ReactElement | null {
  const router = useRouter();
  const queryClient = useQueryClient();
  const preview = useQuery({ queryKey: ["invite", token], queryFn: () => getInvite(token), retry: false });
  const join = useMutation({
    mutationFn: () => acceptInvite(token),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ["workspaces"] });
      void queryClient.invalidateQueries({ queryKey: ["teaching", "workspaces"] });
      router.push("/app");
    },
  });

  const view = resolveInvitation({ isError: preview.isError, error: preview.error, invite: preview.data });

  switch (view.kind) {
    case "missing":
      return <ErrorMessage>{errorDetail(view.error, "This invitation could not be found.")}</ErrorMessage>;
    case "loading":
      return <ContentSkeleton label="Loading" />;
    case "open":
      return (
        <InvitationCard invite={view.invite}>
          <Button className="self-start" isLoading={join.isPending} onClick={() => join.mutate()}>
            Join workspace
          </Button>
          <JoinFailure failed={join.isError} error={join.error} />
        </InvitationCard>
      );
    case "closed":
      return (
        <InvitationCard invite={view.invite}>
          <MutedNote>{CLOSED[view.status]}</MutedNote>
          <JoinFailure failed={join.isError} error={join.error} />
        </InvitationCard>
      );
    default:
      return assertNever(view);
  }
}

function InviteBody({
  view,
  token,
  onGoogle,
  googleBusy,
}: {
  view: InvitePageView;
  token: string;
  onGoogle: () => void;
  googleBusy: boolean;
}): ReactElement | null {
  switch (view.kind) {
    case "checking":
      return null;
    case "signedIn":
      return <Invitation token={token} />;
    case "signedOut":
      return (
        <>
          <MutedNote>Sign in with the Google account the invitation was sent to.</MutedNote>
          <GoogleButton onClick={onGoogle} busy={googleBusy} label="Continue with Google" />
        </>
      );
    default:
      return assertNever(view);
  }
}

/** ``/invites/:token``: sign in, see the invitation, and join the workspace. */
export default function InvitePage() {
  const { token } = useParams<{ token: string }>();
  const { data: me, isLoading } = useAuthMe();
  const google = useGoogleSignIn(`/invites/${token}`);
  const signedIn = me !== undefined && me.role !== "anonymous";

  return (
    <InviteLayout>
      <Link href="/" className="self-start no-underline">
        <Wordmark />
      </Link>
      <InviteHeading>You're invited</InviteHeading>
      <InviteBody view={resolveInvitePage({ isLoading, signedIn })} token={token} onGoogle={google.signIn} googleBusy={google.busy} />
    </InviteLayout>
  );
}
