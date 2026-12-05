import { ArrowLeftIcon, ExternalLinkIcon } from "lucide-react";

import { useApproveContent } from "@/features/content/hooks/useContent";
import { ContentAtVersion } from "@/features/content/components/ContentAtVersion";
import { Button, buttonVariants } from "@/shared/components/ui/button";
import { OverlineSection } from "@/shared/components/ui/Overline";
import { Link } from "@/shared/router";

import { useVersions } from "../hooks/useLessonMaterials";
import type { OpenMaterial } from "../lib/materialsPaneView";
import { openVersionState } from "../lib/openVersionState";
import { ApprovalBadge } from "./ApprovalBadge";
import { DetailHeader, DetailLayout } from "./DetailParts";
import { VersionList } from "./VersionList";

function ApproveOpenVersion({ contentId, version }: { contentId: string; version: number }) {
  const approval = useApproveContent(contentId);
  return (
    <Button
      size="sm"
      isLoading={approval.isPending}
      onClick={() => approval.mutate(version)}
      data-testid="approve-open"
    >
      Approve v{version}
    </Button>
  );
}

/**
 * One material open beside the chat, at one version: the page the server draws for it, whether
 * learners see that version, Approve on exactly that version, and every version with the chat
 * that made it.
 */
export function MaterialDetail({
  at,
  chatNameOf,
  onVersion,
  onBack,
  onChange,
}: {
  at: OpenMaterial;
  chatNameOf: (chatId: string) => string | null;
  onVersion: (version: number) => void;
  onBack: () => void;
  /** Attach a version to the next message. */
  onChange: (version: number) => void;
}) {
  const { material, version } = at;
  const versions = useVersions(material.contentId, true);
  const { isApproved, canApprove, count } = openVersionState(versions.data, version, material.newestVersion);

  return (
    <DetailLayout materialId={material.contentId}>
      <Button variant="ghost" size="sm" onClick={onBack} className="-ml-2 self-start text-muted-foreground">
        <ArrowLeftIcon aria-hidden="true" /> Materials
      </Button>
      <DetailHeader title={material.label} position={`Version ${version} of ${count}`}>
        <ApprovalBadge approved={isApproved} />
        <Link
          href={`/app/content/${encodeURIComponent(material.contentId)}`}
          className={buttonVariants({ variant: "ghost", size: "sm" })}
        >
          <ExternalLinkIcon aria-hidden="true" /> Full page
        </Link>
        {canApprove && <ApproveOpenVersion contentId={material.contentId} version={version} />}
      </DetailHeader>
      <ContentAtVersion contentId={material.contentId} version={version} />
      <OverlineSection label="Changed in" title="Changed in" level="h3" className="gap-1">
        <VersionList
          contentId={material.contentId}
          current={version}
          chatNameOf={chatNameOf}
          onOpen={onVersion}
          onChange={onChange}
        />
      </OverlineSection>
    </DetailLayout>
  );
}
