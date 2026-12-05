import { ContentSkeleton } from "@/shared/components/loading/LoadingSkeletons";
import { assertNever } from "@/shared/lib/assertNever";

import { AuditCard, AuditHeader, AuditLayout, CardStack } from "../components/AuditParts";
import { AuditQueueGroup } from "../components/AuditQueueGroup";
import { Notice } from "../components/Notice";
import { useAuditQueue } from "../hooks/useEvaluation";
import { useRaterSession } from "../hooks/useRaterSession";
import { SourceAuditQueueItem } from "../types";

type QueueView =
  | { completed: SourceAuditQueueItem[]; kind: "items"; toScore: SourceAuditQueueItem[]; total: number }
  | { kind: "empty" }
  | { kind: "loading" }
  | { kind: "signed-out" };

function queueView(isHydrated: boolean, signedIn: boolean, items: SourceAuditQueueItem[]): QueueView {
  if (!isHydrated) {
    return { kind: "loading" };
  }
  if (!signedIn) {
    return { kind: "signed-out" };
  }
  if (items.length === 0) {
    return { kind: "empty" };
  }
  return {
    kind: "items",
    toScore: items.filter((item) => !item.rated),
    completed: items.filter((item) => item.rated),
    total: items.length,
  };
}

function QueueBody({ view }: { view: QueueView }) {
  switch (view.kind) {
    case "empty":
      return (
        <AuditCard gap="large">
          <Notice>0 of 0 audit items still need a score.</Notice>
          <Notice>
            No audit items yet. They appear once an experiment has been run and the audit pack has been built.
          </Notice>
        </AuditCard>
      );
    case "items":
      return (
        <AuditCard gap="large">
          <Notice>
            {view.toScore.length} of {view.total} audit items still need a score.
          </Notice>
          <CardStack>
            <AuditQueueGroup items={view.toScore} label="To score" />
            <AuditQueueGroup items={view.completed} label="Completed" />
          </CardStack>
        </AuditCard>
      );
    case "loading":
      return <ContentSkeleton label="Loading your queue" />;
    case "signed-out":
      return <Notice>Sign in with your rater account to view this queue.</Notice>;
    default:
      return assertNever(view);
  }
}

/** Source-grounding audit queue: items to score, split from already-scored ones. */
export function AuditQueuePage() {
  const { session, isHydrated } = useRaterSession();
  const queueQuery = useAuditQueue(session?.rater_id);
  const view = queueView(isHydrated, session !== null, queueQuery.data ?? []);

  return (
    <AuditLayout spacing="roomy">
      <AuditHeader kicker="Source-grounding audit" title="Source-grounding audit queue">
        Check whether each cited textbook source actually supports the generated excerpt. This is a separate evidence
        layer from the revision-note quality ratings.
      </AuditHeader>
      <QueueBody view={view} />
    </AuditLayout>
  );
}
