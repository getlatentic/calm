import type { ReactElement, ReactNode } from "react";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import { GoogleButton } from "@/features/home/components/landing/GoogleButton";
import { useGoogleSignIn } from "@/features/home/hooks/useGoogleSignIn";
import { errorDetail } from "@/shared/api/errors";
import { Wordmark } from "@/shared/brand/Wordmark";
import { ContentSkeleton } from "@/shared/components/loading/LoadingSkeletons";
import { Button } from "@/shared/components/ui/button";
import { ErrorMessage } from "@/shared/components/ui/ErrorMessage";
import { useAuthMe } from "@/shared/hooks/useAuthMe";
import { assertNever } from "@/shared/lib/assertNever";
import { Link, useParams, useRouter } from "@/shared/router";

import { acceptInvite, getInvite, type InvitePreview } from "./api";
import { InviteHeading, InviteLayout, InviteText, MutedNote, Stack } from "./WorkspaceParts";
import { type InvitePageView, resolveInvitation, resolveInvitePage } from "./workspaceViews";

const CLOSED: Record<Exclude<InvitePreview["status"], "pending">, string> = {
  accepted: "This invitation has been accepted.",
  revoked: "This invitation was withdrawn.",
  expired: "This invitation has expired. Ask for a new one.",
};

function InvitationCard({ invite, children }: { children: ReactNode; invite: InvitePreview }) {
  return (
    <Stack gap={4}>
      <InviteText>
        {invite.invited_by} invited {invite.email} to <strong>{invite.workspace}</strong>.
      </InviteText>
      {children}
    </Stack>
  );
}

function JoinFailure({ failed, error }: { error: unknown; failed: boolean }) {
  if (!failed) {
    return null;
  }
  return <ErrorMessage alert>{errorDetail(error, "You could not join.")}</ErrorMessage>;
}

function Invitation({ token }: { token: string }): null | ReactElement {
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
    case "closed":
      return (
        <InvitationCard invite={view.invite}>
          <MutedNote>{CLOSED[view.status]}</MutedNote>
          <JoinFailure error={join.error} failed={join.isError} />
        </InvitationCard>
      );
    case "loading":
      return <ContentSkeleton label="Loading" />;
    case "missing":
      return <ErrorMessage>{errorDetail(view.error, "This invitation could not be found.")}</ErrorMessage>;
    case "open":
      return (
        <InvitationCard invite={view.invite}>
          <Button className="self-start" isLoading={join.isPending} onClick={() => join.mutate()}>
            Join workspace
          </Button>
          <JoinFailure error={join.error} failed={join.isError} />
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
  googleBusy: boolean;
  onGoogle: () => void;
  token: string;
  view: InvitePageView;
}): null | ReactElement {
  switch (view.kind) {
    case "checking":
      return null;
    case "signedIn":
      return <Invitation token={token} />;
    case "signedOut":
      return (
        <>
          <MutedNote>Sign in with the Google account the invitation was sent to.</MutedNote>
          <GoogleButton busy={googleBusy} label="Continue with Google" onClick={onGoogle} />
        </>
      );
    default:
      return assertNever(view);
  }
}

/** ``/invites/:token``: sign in, see the invitation, and join the workspace. */
export default function InvitePage() {
  const { token = "" } = useParams();
  const { data: me, isLoading } = useAuthMe();
  const google = useGoogleSignIn(`/invites/${token}`);
  const signedIn = me !== undefined && me.role !== "anonymous";

  return (
    <InviteLayout>
      <Link className="self-start no-underline" href="/">
        <Wordmark />
      </Link>
      <InviteHeading>You're invited</InviteHeading>
      <InviteBody
        googleBusy={google.busy}
        token={token}
        view={resolveInvitePage({ isLoading, signedIn })}
        onGoogle={google.signIn}
      />
    </InviteLayout>
  );
}
