import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import { GoogleButton } from "@/features/home/components/landing/GoogleButton";
import { useGoogleSignIn } from "@/features/home/hooks/useGoogleSignIn";
import { errorDetail } from "@/shared/api/errors";
import { Wordmark } from "@/shared/brand/Wordmark";
import { Button } from "@/shared/components/ui/button";
import { useAuthMe } from "@/shared/hooks/useAuthMe";
import { Link, useParams, useRouter } from "@/shared/router";

import { acceptInvite, getInvite, type InvitePreview } from "./api";

const CLOSED: Record<Exclude<InvitePreview["status"], "pending">, string> = {
  accepted: "This invitation has been accepted.",
  revoked: "This invitation was withdrawn.",
  expired: "This invitation has expired. Ask for a new one.",
};

function Invitation({ token }: { token: string }) {
  const router = useRouter();
  const queryClient = useQueryClient();
  const preview = useQuery({ queryKey: ["invite", token], queryFn: () => getInvite(token), retry: false });
  const join = useMutation({
    mutationFn: () => acceptInvite(token),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ["workspaces"] });
      void queryClient.invalidateQueries({ queryKey: ["teaching", "workspaces"] });
      router.push("/research");
    },
  });

  if (preview.isError) return <p className="text-sm text-(--danger)">{errorDetail(preview.error, "This invitation could not be found.")}</p>;
  if (!preview.data) return <p className="text-sm text-(--ink-2)">Loading…</p>;
  const invite = preview.data;
  return (
    <div className="flex flex-col gap-4">
      <p className="text-sm text-(--ink)">
        {invite.invited_by} invited {invite.email} to <strong>{invite.workspace}</strong>.
      </p>
      {invite.status === "pending" ? (
        <Button className="self-start" isLoading={join.isPending} onClick={() => join.mutate()}>
          Join workspace
        </Button>
      ) : (
        <p className="text-sm text-(--ink-2)">{CLOSED[invite.status]}</p>
      )}
      {join.isError ? (
        <p role="alert" className="text-sm text-(--danger)">
          {errorDetail(join.error, "You could not join.")}
        </p>
      ) : null}
    </div>
  );
}

/** ``/invites/:token``: sign in, see the invitation, and join the workspace. */
export default function InvitePage() {
  const { token } = useParams<{ token: string }>();
  const { data: me, isLoading } = useAuthMe();
  const google = useGoogleSignIn(() => undefined);
  const signedIn = me !== undefined && me.role !== "anonymous";

  return (
    <main className="min-h-screen bg-(--bg) px-4 py-10 sm:px-6">
      <div className="mx-auto flex w-full max-w-[440px] flex-col gap-6">
        <Link href="/" className="self-start no-underline">
          <Wordmark />
        </Link>
        <h1 className="text-[32px] font-light tracking-[-0.01em] text-(--ink)">You're invited</h1>
        {isLoading ? null : signedIn ? (
          <Invitation token={token} />
        ) : (
          <>
            <p className="text-sm text-(--ink-2)">Sign in with the Google account the invitation was sent to.</p>
            <GoogleButton onClick={() => void google.signIn()} busy={google.busy} label="Continue with Google" />
            {google.error ? (
              <p role="alert" className="text-sm text-(--danger-ink)">
                {google.error}
              </p>
            ) : null}
          </>
        )}
      </div>
    </main>
  );
}
