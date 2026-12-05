import { assertNever } from "@/shared/lib/assertNever";
import { ContentSkeleton } from "@/shared/components/loading/LoadingSkeletons";
import { Link, useRouter } from "@/shared/router";

import { AuditRatingForm } from "../components/AuditRatingForm";
import {
  ExcerptCard,
  ObjectiveCard,
  ScoreCard,
  SourceCard,
} from "../components/AuditItemPanels";
import {
  AuditLayout,
  BackBar,
  BackLink,
  GroupStack,
  SideBySide,
} from "../components/AuditParts";
import { Notice } from "../components/Notice";
import { useAuditItem, useAuditQueue, useSaveAuditRating } from "../hooks/useEvaluation";
import { useRaterSession } from "../hooks/useRaterSession";
import { generatedExcerptText } from "../services/auditDisplay";
import { SourceAuditItemDetail, SourceAuditRatingSaveRequest } from "../types";

const QUEUE_HREF = "/research/rater/audit";

type ItemView =
  | { kind: "restoring" }
  | { kind: "signed-out" }
  | { kind: "loading" }
  | { kind: "ready"; detail: SourceAuditItemDetail };

function itemView(
  isHydrated: boolean,
  signedIn: boolean,
  detail: SourceAuditItemDetail | undefined,
  isLoading: boolean,
): ItemView {
  if (!isHydrated) return { kind: "restoring" };
  if (!signedIn) return { kind: "signed-out" };
  if (isLoading || !detail) return { kind: "loading" };
  return { kind: "ready", detail };
}

function ItemBody({
  view,
  isSaving,
  onSubmit,
}: {
  view: ItemView;
  isSaving: boolean;
  onSubmit: (payload: SourceAuditRatingSaveRequest) => Promise<void>;
}) {
  switch (view.kind) {
    case "restoring":
      return <Notice>Restoring rater workspace…</Notice>;
    case "signed-out":
      return (
        <Notice>
          Open the <Link className="underline" href={QUEUE_HREF}>audit queue</Link> to sign in first.
        </Notice>
      );
    case "loading":
      return <ContentSkeleton label="Loading audit item" />;
    case "ready":
      return (
        <GroupStack>
          <ObjectiveCard detail={view.detail} />
          <SideBySide>
            <ExcerptCard text={generatedExcerptText(view.detail)} />
            <SourceCard detail={view.detail} />
          </SideBySide>
          <ScoreCard>
            <AuditRatingForm detail={view.detail} isSaving={isSaving} onSubmit={onSubmit} />
          </ScoreCard>
        </GroupStack>
      );
    default:
      return assertNever(view);
  }
}

/** Source-grounding audit workspace for one audit item (excerpt vs cited source). */
export function AuditItemPage({ auditItemId }: { auditItemId: string }) {
  const router = useRouter();
  const { session, isHydrated } = useRaterSession();
  const itemQuery = useAuditItem(auditItemId, session?.rater_id);
  const queueQuery = useAuditQueue(session?.rater_id);
  const saveMutation = useSaveAuditRating(auditItemId, session?.rater_id);
  const view = itemView(isHydrated, session !== null, itemQuery.data, itemQuery.isLoading);

  const nextItem = (queueQuery.data ?? []).find(
    (item) => item.audit_item_id !== auditItemId && !item.rated,
  );
  const goToNext = () => {
    router.push(nextItem ? `${QUEUE_HREF}/${nextItem.audit_item_id}` : QUEUE_HREF);
  };

  return (
    <AuditLayout spacing="compact">
      <BackBar>
        <BackLink href={QUEUE_HREF}>← Audit queue</BackLink>
      </BackBar>

      <ItemBody
        view={view}
        isSaving={saveMutation.isPending}
        onSubmit={(payload) =>
          saveMutation.mutateAsync(payload).then(() => {
            goToNext();
          })
        }
      />
    </AuditLayout>
  );
}
