import { ArrowLeftIcon, ExternalLinkIcon } from "lucide-react";

import { ContentAtVersion } from "@/features/content/components/ContentAtVersion";
import { useApproveContent } from "@/features/content/hooks/useContent";
import { Button, buttonVariants } from "@/shared/components/ui/button";
import { OverlineSection } from "@/shared/components/ui/Overline";
import { Link } from "@/shared/router";

import type { OpenMaterial } from "../lib/materialsPaneView";

import { useVersions } from "../hooks/useLessonMaterials";
import { openVersionState } from "../lib/openVersionState";
import { ApprovalBadge } from "./ApprovalBadge";
import { DetailHeader, DetailLayout } from "./DetailParts";
import { VersionList } from "./VersionList";

function ApproveOpenVersion({ contentId, version }: { contentId: string; version: number }) {
  const approval = useApproveContent(contentId);
  return (
    <Button
      data-testid="approve-open"
      isLoading={approval.isPending}
      size="sm"
      onClick={() => approval.mutate(version)}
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
  chatNameOf: (chatId: string) => null | string;
  onBack: () => void;
  /** Attach a version to the next message. */
  onChange: (version: number) => void;
  onVersion: (version: number) => void;
}) {
  const { material, version } = at;
  const versions = useVersions(material.contentId, true);
  const { isApproved, canApprove, count } = openVersionState(versions.data, version, material.newestVersion);

  return (
    <DetailLayout materialId={material.contentId}>
      <Button className="-ml-2 self-start text-muted-foreground" size="sm" variant="ghost" onClick={onBack}>
        <ArrowLeftIcon aria-hidden="true" /> Materials
      </Button>
      <DetailHeader position={`Version ${version} of ${count}`} title={material.label}>
        <ApprovalBadge approved={isApproved} />
        <Link
          className={buttonVariants({ variant: "ghost", size: "sm" })}
          href={`/app/content/${encodeURIComponent(material.contentId)}`}
        >
          <ExternalLinkIcon aria-hidden="true" /> Full page
        </Link>
        {canApprove && <ApproveOpenVersion contentId={material.contentId} version={version} />}
      </DetailHeader>
      <ContentAtVersion contentId={material.contentId} version={version} />
      <OverlineSection className="gap-1" label="Changed in" level="h3" title="Changed in">
        <VersionList
          chatNameOf={chatNameOf}
          contentId={material.contentId}
          current={version}
          onChange={onChange}
          onOpen={onVersion}
        />
      </OverlineSection>
    </DetailLayout>
  );
}
