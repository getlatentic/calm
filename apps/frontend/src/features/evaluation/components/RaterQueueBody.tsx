import { assertNever } from "@/shared/lib/assertNever";

import type { useWorkQueuePage } from "../hooks/useEvaluation";
import type { RaterSession } from "../types";

import { resolveRaterQueueAccess } from "../services/raterQueueAccess";
import { Notice } from "./Notice";
import { WorkQueueTable } from "./WorkQueueTable";

/** A rater's queue once they are signed in; a sign-in notice before that; nothing while the check runs. */
export function RaterQueueBody({
  isHydrated,
  session,
  queue,
  empty,
  signedOut,
}: {
  empty: string;
  isHydrated: boolean;
  queue: ReturnType<typeof useWorkQueuePage>;
  session: null | RaterSession;
  signedOut: string;
}) {
  const access = resolveRaterQueueAccess(isHydrated, session);
  switch (access) {
    case "pending":
      return null;
    case "signedIn":
      return <WorkQueueTable empty={empty} queue={queue} />;
    case "signedOut":
      return <Notice>{signedOut}</Notice>;
    default:
      return assertNever(access);
  }
}
