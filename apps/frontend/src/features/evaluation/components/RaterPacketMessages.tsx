import type { ReactNode } from "react";

import { ContentSkeleton } from "@/shared/components/loading/LoadingSkeletons";

const CENTERED = "mx-auto flex min-h-screen w-full max-w-3xl items-center justify-center px-6 py-10";
const STACKED =
  "mx-auto flex min-h-screen w-full max-w-3xl flex-col items-center justify-center gap-3 px-6 py-10";

function MessageScreen({ className = CENTERED, children }: { children: ReactNode; className?: string; }) {
  return <main className={className}>{children}</main>;
}

export function RestoringWorkspace() {
  return (
    <MessageScreen>
      <p className="text-sm text-muted-foreground">Restoring rater workspace…</p>
    </MessageScreen>
  );
}

export function SignedOutNotice() {
  return (
    <MessageScreen>
      <p className="text-sm text-muted-foreground">
        Sign in with your rater account to review this note.
      </p>
    </MessageScreen>
  );
}

export function PacketMissing({ backHref }: { backHref: string }) {
  return (
    <MessageScreen className={STACKED}>
      <p className="text-sm text-foreground">This revision note is not in your queue.</p>
      <a className="text-sm font-semibold text-primary hover:underline" href={backHref}>
        Back to your queue
      </a>
    </MessageScreen>
  );
}

export function PacketLoading() {
  return (
    <MessageScreen>
      <ContentSkeleton label="Loading revision note" />
    </MessageScreen>
  );
}
